import type { PrismaClient } from "@prisma/client";
import { UnrecoverableError } from "bullmq";
import {
  isPostEligibleForPublish,
  type PublishJobPayload,
} from "@rudra/shared";
import {
  MockMetaProvider,
  type SocialPublisherProvider,
} from "./providers/mockMetaProvider.js";

export interface AttemptLogEntry {
  attempt: number;
  timestamp: string;
  status: string;
  message: string;
}

export async function processPublishJob(
  payload: PublishJobPayload,
  deps: {
    prisma: PrismaClient;
    provider?: SocialPublisherProvider;
  }
): Promise<{ skipped?: boolean; externalPostId?: string }> {
  const { prisma } = deps;
  const provider = deps.provider ?? new MockMetaProvider();

  const jobRecord = await prisma.publishJob.findUnique({
    where: { id: payload.publishJobId },
    include: {
      post: {
        include: { businessProfile: true },
      },
    },
  });

  if (!jobRecord) {
    throw new UnrecoverableError(
      `PublishJob ${payload.publishJobId} not found in database`
    );
  }

  // Idempotency guard: never publish twice for the same completed job
  if (jobRecord.status === "PUBLISHED" || jobRecord.externalPostId) {
    return {
      skipped: true,
      externalPostId: jobRecord.externalPostId ?? undefined,
    };
  }

  // Strict approval guard inside the worker as well as the API
  const eligibility = isPostEligibleForPublish(jobRecord.post);
  if (!eligibility.eligible || jobRecord.post.approvedVersion !== payload.postVersion) {
    const reason =
      eligibility.reason ??
      `Post version v${payload.postVersion} is no longer approved`;
    const logs = Array.isArray(jobRecord.attemptLogs)
      ? (jobRecord.attemptLogs as unknown as AttemptLogEntry[])
      : [];

    await prisma.publishJob.update({
      where: { id: jobRecord.id },
      data: {
        status: "FAILED",
        lastError: reason,
        attemptLogs: [
          ...logs,
          {
            attempt: jobRecord.attempts + 1,
            timestamp: new Date().toISOString(),
            status: "FAILED",
            message: `Approval guard blocked execution: ${reason}`,
          },
        ] as unknown as object[],
      },
    });
    throw new UnrecoverableError(reason);
  }

  const nextAttempt = jobRecord.attempts + 1;
  const existingLogs = Array.isArray(jobRecord.attemptLogs)
    ? (jobRecord.attemptLogs as unknown as AttemptLogEntry[])
    : [];

  await prisma.publishJob.update({
    where: { id: jobRecord.id },
    data: {
      status: "PROCESSING",
      attempts: nextAttempt,
    },
  });

  // Optional simulated transient failure so evaluators can watch BullMQ retries recover live
  if (jobRecord.simulateFailuresRemaining > 0) {
    const errorMsg = `MockMetaProvider: Simulated transient 503 timeout on attempt ${nextAttempt}`;
    const isFinalAttempt = nextAttempt >= jobRecord.maxAttempts;

    await prisma.publishJob.update({
      where: { id: jobRecord.id },
      data: {
        simulateFailuresRemaining: jobRecord.simulateFailuresRemaining - 1,
        status: isFinalAttempt ? "FAILED" : "QUEUED",
        lastError: errorMsg,
        attemptLogs: [
          ...existingLogs,
          {
            attempt: nextAttempt,
            timestamp: new Date().toISOString(),
            status: "FAILED",
            message: isFinalAttempt
              ? `${errorMsg} (max retries exhausted)`
              : `${errorMsg} — scheduling automatic BullMQ backoff retry`,
          },
        ] as unknown as object[],
      },
    });

    throw new Error(errorMsg);
  }

  try {
    const published = await provider.publish({
      platform: jobRecord.platform,
      caption: jobRecord.post.caption,
      hashtags: jobRecord.post.hashtags,
      cta: jobRecord.post.cta,
      businessName: jobRecord.post.businessProfile.name,
    });

    await prisma.publishJob.update({
      where: { id: jobRecord.id },
      data: {
        status: "PUBLISHED",
        externalPostId: published.externalPostId,
        externalPermalink: published.externalPermalink,
        publishedAt: new Date(),
        lastError: null,
        attemptLogs: [
          ...existingLogs,
          {
            attempt: nextAttempt,
            timestamp: new Date().toISOString(),
            status: "SUCCESS",
            message: `Published via ${published.providerLabel} (${published.externalPostId})`,
          },
        ] as unknown as object[],
      },
    });

    return { externalPostId: published.externalPostId };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown publishing error";
    const isFinalAttempt = nextAttempt >= jobRecord.maxAttempts;

    await prisma.publishJob.update({
      where: { id: jobRecord.id },
      data: {
        status: isFinalAttempt ? "FAILED" : "QUEUED",
        lastError: message,
        attemptLogs: [
          ...existingLogs,
          {
            attempt: nextAttempt,
            timestamp: new Date().toISOString(),
            status: "FAILED",
            message,
          },
        ] as unknown as object[],
      },
    });

    throw err;
  }
}
