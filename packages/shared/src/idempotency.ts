import { createHash } from "node:crypto";
import type { PlatformType } from "./schemas.js";

/**
 * Generates a deterministic SHA-256 idempotency key so repeated publish requests
 * for the same post version, platform, and schedule slot never create duplicate posts.
 */
export function buildIdempotencyKey(params: {
  postId: string;
  platform: PlatformType;
  postVersion: number;
  scheduleSlotIso: string;
}): string {
  const raw = `${params.postId}:${params.platform}:v${params.postVersion}:${params.scheduleSlotIso}`;
  return createHash("sha256").update(raw).digest("hex");
}

/**
 * Rounds an immediate publish timestamp to a 1-minute bucket or uses the exact
 * scheduled ISO timestamp so rapid double-clicks produce identical idempotency keys.
 */
export function normalizeScheduleSlot(
  mode: "IMMEDIATE" | "SCHEDULED",
  scheduledFor?: Date
): string {
  if (mode === "SCHEDULED" && scheduledFor) {
    return scheduledFor.toISOString();
  }
  const now = new Date();
  now.setSeconds(0, 0);
  return `immediate:${now.toISOString()}`;
}
