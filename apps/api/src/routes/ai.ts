import { Router } from "express";
import { z } from "zod";
import {
  FlaggedClaimSchema,
  GenerateContentRequestSchema,
  PlatformSchema,
} from "@rudra/shared";
import { prisma } from "../lib/prisma.js";
import { requireAuth, type AuthenticatedRequest } from "../lib/auth.js";
import {
  createGeminiRunner,
  runContentGenerationGraph,
  validateExistingDraft,
} from "../ai/contentGraph.js";

const router = Router();
router.use(requireAuth);

const ValidateDraftSchema = z.object({
  businessProfileId: z.string().min(1),
  title: z.string().default("Draft Post"),
  caption: z.string().min(1),
  hashtags: z.array(z.string()).default([]),
  cta: z.string().default(""),
});

const FixClaimsSchema = ValidateDraftSchema.extend({
  topic: z.string().default("Product promotion"),
  targetAudience: z.string().default("General audience"),
  tone: z.string().default("Professional and engaging"),
  platforms: z.array(PlatformSchema).default(["FACEBOOK", "INSTAGRAM"]),
  flaggedClaims: z.array(FlaggedClaimSchema).min(1),
});

router.post("/generate", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = GenerateContentRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid generation request", details: parsed.error.flatten() });
      return;
    }

    const profile = await prisma.businessProfile.findFirst({
      where: { id: parsed.data.businessProfileId, userId: req.user!.id },
    });
    if (!profile) {
      res.status(404).json({ error: "Business profile not found" });
      return;
    }

    const result = await runContentGenerationGraph({
      business: {
        name: profile.name,
        industry: profile.industry,
        description: profile.description,
        verifiedFacts: profile.verifiedFacts,
      },
      brief: {
        topic: parsed.data.topic,
        targetAudience: parsed.data.targetAudience,
        tone: parsed.data.tone,
        platforms: parsed.data.platforms,
        feedback: parsed.data.feedback,
        previousDraft: parsed.data.previousDraft
          ? { title: "", ...parsed.data.previousDraft }
          : undefined,
      },
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post("/validate", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = ValidateDraftSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid validation request", details: parsed.error.flatten() });
      return;
    }

    const profile = await prisma.businessProfile.findFirst({
      where: { id: parsed.data.businessProfileId, userId: req.user!.id },
    });
    if (!profile) {
      res.status(404).json({ error: "Business profile not found" });
      return;
    }

    const validation = await validateExistingDraft({
      business: {
        name: profile.name,
        industry: profile.industry,
        description: profile.description,
        verifiedFacts: profile.verifiedFacts,
      },
      draft: {
        title: parsed.data.title,
        caption: parsed.data.caption,
        hashtags: parsed.data.hashtags,
        cta: parsed.data.cta,
      },
    });

    res.json({ validation });
  } catch (err) {
    next(err);
  }
});

router.post("/fix-claims", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = FixClaimsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid claim-fix request", details: parsed.error.flatten() });
      return;
    }

    const profile = await prisma.businessProfile.findFirst({
      where: { id: parsed.data.businessProfileId, userId: req.user!.id },
    });
    if (!profile) {
      res.status(404).json({ error: "Business profile not found" });
      return;
    }

    const runner = createGeminiRunner();
    const business = {
      name: profile.name,
      industry: profile.industry,
      description: profile.description,
      verifiedFacts: profile.verifiedFacts,
    };

    const draft = await runner.refineDraft({
      business,
      brief: {
        topic: parsed.data.topic,
        targetAudience: parsed.data.targetAudience,
        tone: parsed.data.tone,
        platforms: parsed.data.platforms,
      },
      draft: {
        title: parsed.data.title,
        caption: parsed.data.caption,
        hashtags: parsed.data.hashtags,
        cta: parsed.data.cta,
      },
      flaggedClaims: parsed.data.flaggedClaims,
    });

    const validation = await validateExistingDraft({ business, draft, runner });
    res.json({ draft, validation });
  } catch (err) {
    next(err);
  }
});

export default router;
