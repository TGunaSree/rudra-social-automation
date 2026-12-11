import { Router } from "express";
import { JobStatusSchema, PlatformSchema } from "@rudra/shared";
import { prisma } from "../lib/prisma.js";
import { getPublishQueue } from "../lib/redis.js";
import { requireAuth, type AuthenticatedRequest } from "../lib/auth.js";

const router = Router();
router.use(requireAuth);

router.get("/metrics", async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;

    const [
      totalPosts,
      draftPosts,
      pendingApprovalPosts,
      approvedPosts,
      scheduledJobs,
      publishedJobs,
      failedJobs,
      processingJobs,
      queuedJobs,
    ] = await Promise.all([
      prisma.post.count({ where: { userId } }),
      prisma.post.count({ where: { userId, status: "DRAFT" } }),
      prisma.post.count({ where: { userId, status: "PENDING_APPROVAL" } }),
      prisma.post.count({ where: { userId, status: "APPROVED" } }),
      prisma.publishJob.count({
        where: { post: { userId }, status: "SCHEDULED" },
      }),
      prisma.publishJob.count({
        where: { post: { userId }, status: "PUBLISHED" },
      }),
      prisma.publishJob.count({
        where: { post: { userId }, status: "FAILED" },
      }),
      prisma.publishJob.count({
        where: { post: { userId }, status: "PROCESSING" },
      }),
      prisma.publishJob.count({
        where: { post: { userId }, status: "QUEUED" },
      }),
    ]);

    res.json({
      metrics: {
        totalPosts,
        draftPosts,
        pendingApprovalPosts,
        approvedPosts,
        scheduledPosts: scheduledJobs,
        publishedPosts: publishedJobs,
        failedJobs,
        processingJobs,
        queuedJobs,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get("/jobs", async (req: AuthenticatedRequest, res, next) => {
  try {
    const statusParam = req.query.status as string | undefined;
    const platformParam = req.query.platform as string | undefined;

    const statusParsed = statusParam ? JobStatusSchema.safeParse(statusParam) : null;
    const platformParsed = platformParam
      ? PlatformSchema.safeParse(platformParam)
      : null;

    if (statusParam && !statusParsed?.success) {
      res.status(400).json({ error: "Invalid job status filter" });
      return;
    }
    if (platformParam && !platformParsed?.success) {
      res.status(400).json({ error: "Invalid platform filter" });
      return;
    }

    const jobs = await prisma.publishJob.findMany({
      where: {
        post: { userId: req.user!.id },
        ...(statusParsed?.success ? { status: statusParsed.data } : {}),
        ...(platformParsed?.success ? { platform: platformParsed.data } : {}),
      },
      include: {
        post: {
          select: {
            id: true,
            title: true,
            caption: true,
            hashtags: true,
            cta: true,
            status: true,
            version: true,
            businessProfile: {
              select: { id: true, name: true, brandColor: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ jobs });
  } catch (err) {
    next(err);
  }
});

router.get("/jobs/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const job = await prisma.publishJob.findFirst({
      where: {
        id: String(req.params.id),
        post: { userId: req.user!.id },
      },
      include: {
        post: {
          include: {
            businessProfile: true,
          },
        },
      },
    });

    if (!job) {
      res.status(404).json({ error: "Publish job not found" });
      return;
    }

    res.json({ job });
  } catch (err) {
    next(err);
  }
});

router.post("/jobs/:id/retry", async (req: AuthenticatedRequest, res, next) => {
  try {
    const job = await prisma.publishJob.findFirst({
      where: {
        id: String(req.params.id),
        post: { userId: req.user!.id },
      },
      include: { post: true },
    });

    if (!job) {
      res.status(404).json({ error: "Publish job not found" });
      return;
    }

    if (job.status !== "FAILED") {
      res.status(409).json({
        error: `Only FAILED jobs can be retried (current status: ${job.status})`,
      });
      return;
    }

    if (job.post.status !== "APPROVED" || job.post.approvedVersion !== job.postVersion) {
      res.status(409).json({
        error: "Post approval is no longer valid for this job version; re-approve and re-publish.",
      });
      return;
    }

    const existingLogs = Array.isArray(job.attemptLogs) ? job.attemptLogs : [];
    const retryBullId = `${job.idempotencyKey}:manual:${Date.now()}`;

    const updated = await prisma.publishJob.update({
      where: { id: job.id },
      data: {
        status: "QUEUED",
        bullmqJobId: retryBullId,
        lastError: null,
        attemptLogs: [
          ...existingLogs,
          {
            attempt: job.attempts,
            timestamp: new Date().toISOString(),
            status: "QUEUED",
            message: "Manual retry triggered from Dashboard",
          },
        ],
      },
    });

    const queue = getPublishQueue();
    await queue.add(
      "publish-social-post",
      {
        publishJobId: job.id,
        postId: job.postId,
        platform: job.platform,
        postVersion: job.postVersion,
        idempotencyKey: job.idempotencyKey,
      },
      {
        jobId: retryBullId,
        delay: 0,
      }
    );

    res.json({ job: updated });
  } catch (err) {
    next(err);
  }
});

router.delete("/jobs/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const job = await prisma.publishJob.findFirst({
      where: {
        id: String(req.params.id),
        post: { userId: req.user!.id },
      },
    });

    if (!job) {
      res.status(404).json({ error: "Publish job not found" });
      return;
    }

    if (job.status !== "SCHEDULED" && job.status !== "QUEUED") {
      res.status(409).json({
        error: `Cannot cancel a job in status ${job.status}`,
      });
      return;
    }

    if (job.bullmqJobId) {
      const queue = getPublishQueue();
      const bullJob = await queue.getJob(job.bullmqJobId);
      if (bullJob) {
        await bullJob.remove();
      }
    }

    await prisma.publishJob.delete({ where: { id: job.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
