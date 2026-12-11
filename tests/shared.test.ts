import { describe, expect, it } from "vitest";
import {
  buildIdempotencyKey,
  canTransitionPostStatus,
  isPostEligibleForPublish,
  normalizeScheduleSlot,
  resolveEditTransition,
} from "../packages/shared/src/index.js";

describe("Idempotency Helpers", () => {
  it("produces deterministic SHA-256 keys for identical inputs", () => {
    const k1 = buildIdempotencyKey({
      postId: "post_123",
      platform: "FACEBOOK",
      postVersion: 2,
      scheduleSlotIso: "2026-12-12T10:00:00.000Z",
    });
    const k2 = buildIdempotencyKey({
      postId: "post_123",
      platform: "FACEBOOK",
      postVersion: 2,
      scheduleSlotIso: "2026-12-12T10:00:00.000Z",
    });
    expect(k1).toBe(k2);
    expect(k1).toHaveLength(64);
  });

  it("changes idempotency key when platform or post version changes", () => {
    const fb = buildIdempotencyKey({
      postId: "post_123",
      platform: "FACEBOOK",
      postVersion: 1,
      scheduleSlotIso: "2026-12-12T10:00:00.000Z",
    });
    const ig = buildIdempotencyKey({
      postId: "post_123",
      platform: "INSTAGRAM",
      postVersion: 1,
      scheduleSlotIso: "2026-12-12T10:00:00.000Z",
    });
    const v2 = buildIdempotencyKey({
      postId: "post_123",
      platform: "FACEBOOK",
      postVersion: 2,
      scheduleSlotIso: "2026-12-12T10:00:00.000Z",
    });
    expect(fb).not.toBe(ig);
    expect(fb).not.toBe(v2);
  });

  it("normalizes scheduled slots to exact ISO timestamps", () => {
    const dt = new Date("2026-12-15T14:30:00.000Z");
    expect(normalizeScheduleSlot("SCHEDULED", dt)).toBe(
      "2026-12-15T14:30:00.000Z"
    );
  });
});

describe("Approval State Machine & Guards", () => {
  it("blocks publishing for DRAFT, PENDING_APPROVAL, and REJECTED posts", () => {
    expect(
      isPostEligibleForPublish({
        status: "DRAFT",
        version: 1,
        approvedVersion: null,
      }).eligible
    ).toBe(false);

    expect(
      isPostEligibleForPublish({
        status: "PENDING_APPROVAL",
        version: 1,
        approvedVersion: null,
      }).eligible
    ).toBe(false);

    expect(
      isPostEligibleForPublish({
        status: "REJECTED",
        version: 1,
        approvedVersion: null,
      }).eligible
    ).toBe(false);
  });

  it("blocks publishing when approvedVersion lags behind current version", () => {
    const check = isPostEligibleForPublish({
      status: "APPROVED",
      version: 2,
      approvedVersion: 1,
    });
    expect(check.eligible).toBe(false);
    expect(check.reason).toContain("v2");
  });

  it("allows publishing only when APPROVED and approvedVersion matches", () => {
    expect(
      isPostEligibleForPublish({
        status: "APPROVED",
        version: 2,
        approvedVersion: 2,
      })
    ).toEqual({ eligible: true });
  });

  it("resets APPROVED posts back to DRAFT on edit and clears approvedVersion", () => {
    expect(resolveEditTransition("APPROVED")).toEqual({
      nextStatus: "DRAFT",
      clearApprovedVersion: true,
      bumpVersion: true,
    });
    expect(canTransitionPostStatus("PENDING_APPROVAL", "APPROVED")).toBe(true);
    expect(canTransitionPostStatus("DRAFT", "APPROVED")).toBe(false);
  });
});
