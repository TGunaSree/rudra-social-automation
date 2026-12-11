import { Router } from "express";
import {
  ApprovalDecisionSchema,
  CreatePostSchema,
  PostStatusSchema,
  PublishPostSchema,
  RejectDecisionSchema,
  UpdatePostSchema,
  buildIdempotencyKey,
  isPostEligibleForPublish,
  normalizeScheduleSlot,
  resolveEditTransition,
} from "@rudra/shared";
import { prisma } from "../lib/prisma.js";
import { getPublishQueue } from "../lib/redis.js";
import { requireAuth, type AuthenticatedRequest } from "../lib/auth.js";

const router = Router();
router.use(requireAuth);

router.get("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const statusParam = req.query.status as string | undefined;
    const profileParam = req.query.businessProfileId as string | undefined;

    const statusParsed = statusParam
      ? PostStatusSchema.safeParse(statusParam)
      : null;

    if (statusParam && !statusParsed?.success) {
      res.status(400).json({ error: "Invalid post status filter" });
      return;
    }

    const posts = await prisma.post.findMany({
      where: {
        userId: req.user!.id,
        ...(statusParsed?.success ? { status: statusParsed.data } : {}),
        ...(profileParam ? { businessProfileId: profileParam } : {}),
      },
      include: {
        businessProfile: {
          select: { id: true, name: true, industry: true, brandColor: true },
        },
        publishJobs: {
          orderBy: { createdAt: "desc" },
        },
        approvalHistory: {
          orderBy: { createdAt: "desc" },
          include: {
            actor: { select: { id: true, name: true, email: true } },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    res.json({ posts });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CreatePostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid post payload", details: parsed.error.flatten() });
      return;
    }

    const profile = await prisma.businessProfile.findFirst({
      where: { id: parsed.data.businessProfileId, userId: req.user!.id },
    });
    if (!profile) {
      res.status(404).json({ error: "Business profile not found" });
      return;
    }

    const post = await prisma.$transaction(async (tx) => {
      const created = await tx.post.create({
        data: {
          userId: req.user!.id,
          businessProfileId: profile.id,
          title: parsed.data.title,
          topic: parsed.data.topic,
          targetAudience: parsed.data.targetAudience,
          tone: parsed.data.tone,
          caption: parsed.data.caption,
          hashtags: parsed.data.hashtags,
          cta: parsed.data.cta,
          platforms: parsed.data.platforms,
          validationResult: parsed.data.validationResult ?? undefined,
          status: "DRAFT",
          version: 1,
        },
      });

      await tx.approvalHistory.create({
        data: {
          postId: created.id,
          actorId: req.user!.id,
          action: "CREATED",
          fromStatus: null,
          toStatus: "DRAFT",
          postVersion: 1,
          comment: "Saved as draft",
        },
      });

      return created;
    });

    res.status(201).json({ post });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const post = await prisma.post.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
      include: {
        businessProfile: true,
        publishJobs: { orderBy: { createdAt: "desc" } },
        approvalHistory: {
          orderBy: { createdAt: "desc" },
          include: { actor: { select: { id: true, name: true, email: true } } },
        },
      },
    });
    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }
    res.json({ post });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = UpdatePostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid post update payload", details: parsed.error.flatten() });
      return;
    }

    const existing = await prisma.post.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
    });
    if (!existing) {
      res.status(404).json({ error: "Post not found" });
      return;
    }

    const transition = resolveEditTransition(existing.status);
    const nextVersion = transition.bumpVersion
      ? existing.version + 1
      : existing.version;
    const { isRegenerated, ...updateFields } = parsed.data;

    const post = await prisma.$transaction(async (tx) => {
      const updated = await tx.post.update({
        where: { id: existing.id },
        data: {
          ...updateFields,
          status: transition.nextStatus,
          version: nextVersion,
          ...(transition.clearApprovedVersion ? { approvedVersion: null } : {}),
        },
      });

      await tx.approvalHistory.create({
        data: {
          postId: existing.id,
          actorId: req.user!.id,
          action: isRegenerated ? "REGENERATED" : "EDITED",
          fromStatus: existing.status,
          toStatus: transition.nextStatus,
          postVersion: nextVersion,
          comment: transition.clearApprovedVersion
            ? "Edited after prior decision; re-approval required."
            : "Content updated.",
        },
      });

      return updated;
    });

    res.json({ post });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/submit", async (req: AuthenticatedRequest, res, next) => {
  try {
    const existing = await prisma.post.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
    });
    if (!existing) {
      res.status(404).json({ error: "Post not found" });
      return;
    }

    if (existing.status !== "DRAFT" && existing.status !== "REJECTED") {
      res.status(409).json({
        error: `Only DRAFT or REJECTED posts can be submitted for approval (current: ${existing.status})`,
      });
      return;
    }

    const post = await prisma.$transaction(async (tx) => {
      const updated = await tx.post.update({
        where: { id: existing.id },
        data: { status: "PENDING_APPROVAL" },
      });

      await tx.approvalHistory.create({
        data: {
          postId: existing.id,
          actorId: req.user!.id,
          action: "SUBMITTED",
          fromStatus: existing.status,
          toStatus: "PENDING_APPROVAL",
          postVersion: existing.version,
          comment: "Submitted for review",
        },
      });

      return updated;
    });

    res.json({ post });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/approve", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = ApprovalDecisionSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid approval payload", details: parsed.error.flatten() });
      return;
    }

    const existing = await prisma.post.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
    });
    if (!existing) {
      res.status(404).json({ error: "Post not found" });
      return;
    }

    if (existing.status !== "PENDING_APPROVAL" && existing.status !== "DRAFT") {
      res.status(409).json({
        error: `Post cannot be approved from status ${existing.status}`,
      });
      return;
    }

    const post = await prisma.$transaction(async (tx) => {
      const updated = await tx.post.update({
        where: { id: existing.id },
        data: {
          status: "APPROVED",
          approvedVersion: existing.version,
        },
      });

      await tx.approvalHistory.create({
        data: {
          postId: existing.id,
          actorId: req.user!.id,
          action: "APPROVED",
          fromStatus: existing.status,
          toStatus: "APPROVED",
          postVersion: existing.version,
          comment: parsed.data.comment ?? "Explicitly approved for publishing",
        },
      });

      return updated;
    });

    res.json({ post });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/reject", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = RejectDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Rejection reason is required", details: parsed.error.flatten() });
      return;
    }

    const existing = await prisma.post.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
    });
    if (!existing) {
      res.status(404).json({ error: "Post not found" });
      return;
    }

    if (existing.status !== "PENDING_APPROVAL" && existing.status !== "APPROVED") {
      res.status(409).json({
        error: `Post cannot be rejected from status ${existing.status}`,
      });
      return;
    }

    const post = await prisma.$transaction(async (tx) => {
      const updated = await tx.post.update({
        where: { id: existing.id },
        data: {
          status: "REJECTED",
          approvedVersion: null,
        },
      });

      await tx.approvalHistory.create({
        data: {
          postId: existing.id,
          actorId: req.user!.id,
          action: "REJECTED",
          fromStatus: existing.status,
          toStatus: "REJECTED",
          postVersion: existing.version,
          comment: parsed.data.comment,
        },
      });

      return updated;
    });

    res.json({ post });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/publish", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = PublishPostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid publish request", details: parsed.error.flatten() });
      return;
    }

    const post = await prisma.post.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
    });
    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }

    const eligibility = isPostEligibleForPublish(post);
    if (!eligibility.eligible) {
      res.status(409).json({ error: eligibility.reason });
      return;
    }

    let scheduledDate: Date | undefined;
    let delayMs = 0;

    if (parsed.data.mode === "SCHEDULED") {
      if (!parsed.data.scheduledFor) {
        res.status(400).json({ error: "scheduledFor timestamp is required for SCHEDULED mode" });
        return;
      }
      scheduledDate = new Date(parsed.data.scheduledFor);
      delayMs = scheduledDate.getTime() - Date.now();
      if (delayMs < 1000) {
        res.status(400).json({ error: "Scheduled time must be in the future" });
        return;
      }
    }

    const scheduleSlotIso = normalizeScheduleSlot(parsed.data.mode, scheduledDate);
    const queue = getPublishQueue();
    const createdOrExistingJobs = [];

    for (const platform of parsed.data.platforms) {
      const idempotencyKey = buildIdempotencyKey({
        postId: post.id,
        platform,
        postVersion: post.version,
        scheduleSlotIso,
      });

      const existingJob = await prisma.publishJob.findUnique({
        where: { idempotencyKey },
      });

      if (existingJob) {
        createdOrExistingJobs.push({ job: existingJob, deduplicated: true });
        continue;
      }

      const initialStatus = parsed.data.mode === "SCHEDULED" ? "SCHEDULED" : "QUEUED";

      const jobRecord = await prisma.publishJob.create({
        data: {
          postId: post.id,
          platform,
          idempotencyKey,
          bullmqJobId: idempotencyKey,
          postVersion: post.version,
          status: initialStatus,
          simulateFailuresRemaining: parsed.data.simulateFailures,
          scheduledFor: scheduledDate ?? null,
          attemptLogs: [
            {
              attempt: 0,
              timestamp: new Date().toISOString(),
              status: initialStatus,
              message:
                parsed.data.mode === "SCHEDULED"
                  ? `Scheduled for ${scheduledDate!.toISOString()}`
                  : "Enqueued for immediate publishing",
            },
          ],
        },
      });

      await queue.add(
        "publish-social-post",
        {
          publishJobId: jobRecord.id,
          postId: post.id,
          platform,
          postVersion: post.version,
          idempotencyKey,
        },
        {
          jobId: idempotencyKey,
          delay: delayMs,
        }
      );

      createdOrExistingJobs.push({ job: jobRecord, deduplicated: false });
    }

    res.status(202).json({
      message:
        parsed.data.mode === "SCHEDULED"
          ? "Post scheduled for background publishing"
          : "Post queued for immediate background publishing",
      results: createdOrExistingJobs,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
