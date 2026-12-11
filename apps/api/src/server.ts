import { buildApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { closeQueueConnections } from "./lib/redis.js";

const app = buildApp();

const server = app.listen(env.PORT, env.HOST, () => {
  console.log(`[API] Server listening on http://${env.HOST}:${env.PORT}`);
});

async function shutdown(signal: string) {
  console.log(`[API] Received ${signal}, shutting down gracefully...`);
  server.close(async () => {
    await closeQueueConnections();
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
