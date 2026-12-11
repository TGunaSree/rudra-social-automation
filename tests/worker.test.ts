import type { PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { processPublishJob } from "../apps/worker/src/processor.js";
import type { SocialPublisherProvider } from "../apps/worker/src/providers/mockMetaProvider.js";

function createFakePrisma(initialJob: Record<string, unknown>) {
  const state = structuredClone(initialJob) as Record<string, unknown>;
  return {
    state,
    prisma: {
      publishJob: {
        findUnique: vi.fn(async () => structuredClone(state)),
        update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          Object.assign(state, data);
          return structuredClone(state);
        }),
      },
    } as unknown as PrismaClient,
  };
}

describe("BullMQ Worker Processor (Idempotency, Approval Gate & Retries)", () => {
  it("skips duplicate execution when job is already PUBLISHED (idempotency)", async () => {
    const { prisma } = createFakePrisma({
      id: "job_1",
      postId: "post_1",
      platform: "FACEBOOK",
      postVersion: 1,
      status: "PUBLISHED",
      externalPostId: "fb_mock_12345",
      attempts: 1,
      maxAttempts: 4,
      simulateFailuresRemaining: 0,
      attemptLogs: [],
      post: {
        status: "APPROVED",
        version: 1,
        approvedVersion: 1,
        caption: "Hello",
        hashtags: [],
        cta: "Go",
        businessProfile: { name: "Lumina" },
      },
    });

    const provider: SocialPublisherProvider = { publish: vi.fn() };
    const result = await processPublishJob(
      {
        publishJobId: "job_1",
        postId: "post_1",
        platform: "FACEBOOK",
        postVersion: 1,
        idempotencyKey: "abc",
      },
      { prisma, provider }
    );

    expect(result.skipped).toBe(true);
    expect(provider.publish).not.toHaveBeenCalled();
  });

  it("blocks publishing and throws UnrecoverableError if post is not APPROVED", async () => {
    const { prisma, state } = createFakePrisma({
      id: "job_2",
      postId: "post_2",
      platform: "INSTAGRAM",
      postVersion: 1,
      status: "QUEUED",
      externalPostId: null,
      attempts: 0,
      maxAttempts: 4,
      simulateFailuresRemaining: 0,
      attemptLogs: [],
      post: {
        status: "DRAFT",
        version: 1,
        approvedVersion: null,
        caption: "Unapproved copy",
        hashtags: [],
        cta: "Go",
        businessProfile: { name: "Lumina" },
      },
    });

    const provider: SocialPublisherProvider = { publish: vi.fn() };

    await expect(
      processPublishJob(
        {
          publishJobId: "job_2",
          postId: "post_2",
          platform: "INSTAGRAM",
          postVersion: 1,
          idempotencyKey: "def",
        },
        { prisma, provider }
      )
    ).rejects.toThrow("APPROVED");

    expect(state.status).toBe("FAILED");
    expect(provider.publish).not.toHaveBeenCalled();
  });

  it("fails on simulated transient error first, then publishes on retry", async () => {
    const { prisma, state } = createFakePrisma({
      id: "job_3",
      postId: "post_3",
      platform: "FACEBOOK",
      postVersion: 1,
      status: "QUEUED",
      externalPostId: null,
      attempts: 0,
      maxAttempts: 4,
      simulateFailuresRemaining: 1,
      attemptLogs: [],
      post: {
        status: "APPROVED",
        version: 1,
        approvedVersion: 1,
        caption: "Approved copy",
        hashtags: ["#Test"],
        cta: "Visit us",
        businessProfile: { name: "Lumina" },
      },
    });

    const provider: SocialPublisherProvider = {
      publish: vi.fn().mockResolvedValue({
        externalPostId: "fb_mock_999",
        externalPermalink: "https://facebook.mock.rudra.ai/posts/fb_mock_999",
        providerLabel: "MockMetaProvider",
      }),
    };

    const payload = {
      publishJobId: "job_3",
      postId: "post_3",
      platform: "FACEBOOK" as const,
      postVersion: 1,
      idempotencyKey: "ghi",
    };

    await expect(processPublishJob(payload, { prisma, provider })).rejects.toThrow(
      "Simulated transient"
    );
    expect(state.status).toBe("QUEUED");
    expect(state.simulateFailuresRemaining).toBe(0);

    const retryResult = await processPublishJob(payload, { prisma, provider });
    expect(retryResult.externalPostId).toBe("fb_mock_999");
    expect(state.status).toBe("PUBLISHED");
    expect(state.attempts).toBe(2);
  });
});
