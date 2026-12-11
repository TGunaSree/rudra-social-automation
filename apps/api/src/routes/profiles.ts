import { Router } from "express";
import { BusinessProfileInputSchema } from "@rudra/shared";
import { prisma } from "../lib/prisma.js";
import { requireAuth, type AuthenticatedRequest } from "../lib/auth.js";

const router = Router();
router.use(requireAuth);

router.get("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const profiles = await prisma.businessProfile.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: "desc" },
    });
    res.json({ profiles });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = BusinessProfileInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid business profile data", details: parsed.error.flatten() });
      return;
    }

    const profile = await prisma.businessProfile.create({
      data: {
        userId: req.user!.id,
        ...parsed.data,
      },
    });
    res.status(201).json({ profile });
  } catch (err) {
    next(err);
  }
});

router.put("/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = BusinessProfileInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid business profile data", details: parsed.error.flatten() });
      return;
    }

    const existing = await prisma.businessProfile.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
    });
    if (!existing) {
      res.status(404).json({ error: "Business profile not found" });
      return;
    }

    const profile = await prisma.businessProfile.update({
      where: { id: existing.id },
      data: parsed.data,
    });
    res.json({ profile });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const existing = await prisma.businessProfile.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
    });
    if (!existing) {
      res.status(404).json({ error: "Business profile not found" });
      return;
    }

    await prisma.businessProfile.delete({ where: { id: existing.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
