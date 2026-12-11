import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { SOCIAL_PUBLISH_QUEUE, type PublishJobPayload } from "@rudra/shared";
import { processPublishJob } from "./processor.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
dotenv.config();

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
const prisma = new PrismaClient();
const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });

const worker = new Worker<PublishJobPayload>(
  SOCIAL_PUBLISH_QUEUE,
  async (job) => {
    console.log(
      `[Worker] Processing job=${job.id} platform=${job.data.platform} attempt=${job.attemptsMade + 1}`
    );
    return processPublishJob(job.data, { prisma });
  },
  {
    connection,
    concurrency: 5,
  }
);

worker.on("completed", (job, result) => {
  console.log(`[Worker] Completed job=${job.id}`, result);
});

worker.on("failed", (job, err) => {
  console.error(
    `[Worker] Failed job=${job?.id} attempt=${job?.attemptsMade}:`,
    err.message
  );
});

console.log(`[Worker] Listening on queue "${SOCIAL_PUBLISH_QUEUE}" (${redisUrl})`);

async function shutdown(signal: string) {
  console.log(`[Worker] Received ${signal}, closing worker...`);
  await worker.close();
  await connection.quit();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
