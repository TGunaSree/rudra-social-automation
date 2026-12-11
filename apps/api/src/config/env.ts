import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });
dotenv.config();

export const env = {
  PORT: Number(process.env.PORT ?? 4000),
  HOST: process.env.HOST ?? "0.0.0.0",
  DATABASE_URL:
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@localhost:5432/rudra_social?schema=public",
  REDIS_URL: process.env.REDIS_URL ?? "redis://localhost:6379",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? "",
  GEMINI_MODEL: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
  JWT_SECRET: process.env.JWT_SECRET ?? "rudra-dev-secret-change-in-production",
  CORS_ORIGIN: process.env.CORS_ORIGIN ?? "http://localhost:3000",
  ENABLE_MOCK_PUBLISHER: (process.env.ENABLE_MOCK_PUBLISHER ?? "true") === "true",
};
