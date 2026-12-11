import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { SOCIAL_PUBLISH_QUEUE, type PublishJobPayload } from "@rudra/shared";
import { env } from "../config/env.js";

let queueInstance: Queue<PublishJobPayload> | null = null;
let redisInstance: Redis | null = null;

export function getRedisConnection(): Redis {
  if (!redisInstance) {
    redisInstance = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
    });
  }
  return redisInstance;
}

export function getPublishQueue(): Queue<PublishJobPayload> {
  if (!queueInstance) {
    queueInstance = new Queue<PublishJobPayload>(SOCIAL_PUBLISH_QUEUE, {
      connection: getRedisConnection(),
      defaultJobOptions: {
        attempts: 4,
        backoff: {
          type: "exponential",
          delay: 5000,
        },
        removeOnComplete: { count: 200 },
        removeOnFail: false,
      },
    });
  }
  return queueInstance;
}

export async function closeQueueConnections(): Promise<void> {
  if (queueInstance) {
    await queueInstance.close();
    queueInstance = null;
  }
  if (redisInstance) {
    await redisInstance.quit();
    redisInstance = null;
  }
}
