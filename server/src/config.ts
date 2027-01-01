import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(rootDir, ".env") });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().min(1).default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1).default(path.join(rootDir, "data", "manager.db")),
  ENCRYPTION_KEY: z.string().min(16).default("dev-only-change-this-encryption-key-32"),
  ADMIN_EMAIL: z.string().email().default("admin@contoh.local"),
  ADMIN_PASSWORD: z.string().min(8).default("admin12345"),
  AI_BASE_URL: z.string().default("http://127.0.0.1:20128/v1"),
  AI_API_KEY: z.string().default(""),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(20000),
  AI_MODEL_DEFAULT: z.string().min(1).default("default"),
  AI_MODEL_SKILL: z.string().default(""),
  AI_MODEL_COMMENTS: z.string().default(""),
  AI_MODEL_IDEAS: z.string().default(""),
  AI_MODEL_REPORT: z.string().default(""),
  AI_MODEL_STRATEGY: z.string().default(""),
});

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  host: string;
  port: number;
  appUrl: string;
  databaseUrl: string;
  encryptionKey: string;
  adminEmail: string;
  adminPassword: string;
  ai: {
    baseUrl: string;
    apiKey: string;
    timeoutMs: number;
    models: {
      default: string;
      skill?: string;
      comments?: string;
      ideas?: string;
      report?: string;
      strategy?: string;
    };
  };
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.parse(env);

  if (parsed.NODE_ENV === "production") {
    if (
      parsed.ENCRYPTION_KEY === "dev-only-change-this-encryption-key-32" ||
      parsed.ENCRYPTION_KEY.startsWith("ganti-") ||
      parsed.ENCRYPTION_KEY.length < 32
    ) {
      throw new Error("ENCRYPTION_KEY wajib diatur minimal 32 karakter acak di lingkungan produksi.");
    }
    if (
      parsed.ADMIN_PASSWORD === "admin12345" ||
      parsed.ADMIN_PASSWORD.startsWith("ganti-")
    ) {
      throw new Error("ADMIN_PASSWORD wajib diganti di lingkungan produksi.");
    }
  }

  const databaseUrl =
    parsed.DATABASE_URL === ":memory:" || path.isAbsolute(parsed.DATABASE_URL)
      ? parsed.DATABASE_URL
      : path.resolve(rootDir, parsed.DATABASE_URL);

  return {
    nodeEnv: parsed.NODE_ENV,
    host: parsed.HOST,
    port: parsed.PORT,
    appUrl: parsed.APP_URL.replace(/\/+$/, ""),
    databaseUrl,
    encryptionKey: parsed.ENCRYPTION_KEY,
    adminEmail: parsed.ADMIN_EMAIL.toLowerCase(),
    adminPassword: parsed.ADMIN_PASSWORD,
    ai: {
      baseUrl: parsed.AI_BASE_URL.replace(/\/+$/, ""),
      apiKey: parsed.AI_API_KEY,
      timeoutMs: parsed.AI_TIMEOUT_MS,
      models: {
        default: parsed.AI_MODEL_DEFAULT,
        skill: parsed.AI_MODEL_SKILL || undefined,
        comments: parsed.AI_MODEL_COMMENTS || undefined,
        ideas: parsed.AI_MODEL_IDEAS || undefined,
        report: parsed.AI_MODEL_REPORT || undefined,
        strategy: parsed.AI_MODEL_STRATEGY || undefined,
      },
    },
  };
}
