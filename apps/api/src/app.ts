import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { getRedisConnection } from "./lib/redis.js";
import aiRoutes from "./routes/ai.js";
import authRoutes from "./routes/auth.js";
import dashboardRoutes from "./routes/dashboard.js";
import postRoutes from "./routes/posts.js";
import profileRoutes from "./routes/profiles.js";

export function buildApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", async (_req, res) => {
    const checks = { postgres: "unknown", redis: "unknown" };
    try {
      await prisma.$queryRaw`SELECT 1`;
      checks.postgres = "ok";
    } catch {
      checks.postgres = "error";
    }

    try {
      const redis = getRedisConnection();
      const pong = await redis.ping();
      checks.redis = pong === "PONG" ? "ok" : "error";
    } catch {
      checks.redis = "error";
    }

    const healthy = checks.postgres === "ok" && checks.redis === "ok";
    res.status(healthy ? 200 : 503).json({
      status: healthy ? "ok" : "degraded",
      checks,
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/business-profiles", profileRoutes);
  app.use("/api/ai", aiRoutes);
  app.use("/api/posts", postRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api", dashboardRoutes); // exposes /api/jobs & /api/jobs/:id cleanly too

  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error("[API Error]", err);
    const isTransient =
      err.message.includes("GEMINI_API_KEY") ||
      err.message.includes("503") ||
      err.message.includes("UNAVAILABLE");
    const statusCode = isTransient ? 503 : 500;
    res.status(statusCode).json({
      error: isTransient && !err.message.includes("GEMINI_API_KEY")
        ? "Gemini AI is temporarily experiencing high demand. Please retry in a moment."
        : err.message || "Internal server error",
    });
  });

  return app;
}
