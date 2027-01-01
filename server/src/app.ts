import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cookie from "@fastify/cookie";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance } from "fastify";
import { AIService } from "./ai/AIService.js";
import type { AppConfig } from "./config.js";
import type { AppDatabase } from "./db/index.js";
import { aiRoutes } from "./routes/ai.js";
import { auditRoutes } from "./routes/audit.js";
import { authRoutes } from "./routes/auth.js";
import { creatorRoutes } from "./routes/creators.js";
import { settingsRoutes } from "./routes/settings.js";
import { youtubeRoutes } from "./routes/youtube.js";
import {
  getSessionUser,
  SESSION_COOKIE_NAME,
  type AuthenticatedUser,
} from "./services/auth.js";

declare module "fastify" {
  interface FastifyInstance {
    config: AppConfig;
    db: AppDatabase;
    ai: AIService;
  }

  interface FastifyRequest {
    user: AuthenticatedUser | null;
  }
}

export interface BuildAppOptions {
  config: AppConfig;
  db: AppDatabase;
  ai?: AIService;
  youtubeFetch?: typeof fetch;
  logger?: boolean;
  webDistDir?: string;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_WEB_DIST_DIR = path.resolve(__dirname, "../..", "web", "dist");

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? options.config.nodeEnv !== "test",
  });

  const aiService =
    options.ai ??
    new AIService({
      baseUrl: options.config.ai.baseUrl,
      apiKey: options.config.ai.apiKey,
      timeoutMs: options.config.ai.timeoutMs,
      models: options.config.ai.models,
    });

  app.decorate("config", options.config);
  app.decorate("db", options.db);
  app.decorate("ai", aiService);
  app.decorateRequest("user", null);

  await app.register(cookie);

  app.addHook("onRequest", async (request, reply) => {
    const pathname = request.url.split("?")[0];
    if (!pathname.startsWith("/api/")) {
      return;
    }

    if (pathname === "/api/auth/login" && request.method === "POST") {
      return;
    }

    const token = request.cookies[SESSION_COOKIE_NAME];
    if (!token) {
      return reply.code(401).send({ error: "Autentikasi diperlukan." });
    }

    const user = await getSessionUser(app.db, token);
    if (!user) {
      return reply.code(401).send({ error: "Sesi tidak valid atau sudah kedaluwarsa." });
    }

    request.user = user;
  });

  await app.register(authRoutes);
  await app.register(creatorRoutes);
  await app.register(settingsRoutes);
  await app.register(youtubeRoutes, { fetchImpl: options.youtubeFetch });
  await app.register(aiRoutes);
  await app.register(auditRoutes);

  const webDistDir = options.webDistDir ?? DEFAULT_WEB_DIST_DIR;
  if (fs.existsSync(webDistDir)) {
    await app.register(fastifyStatic, {
      root: webDistDir,
      prefix: "/",
      wildcard: false,
    });

    app.setNotFoundHandler((request, reply) => {
      const pathname = request.url.split("?")[0];
      if (pathname.startsWith("/api/")) {
        return reply.code(404).send({ error: "Endpoint tidak ditemukan." });
      }
      return reply.sendFile("index.html");
    });
  } else {
    app.setNotFoundHandler((request, reply) => {
      const pathname = request.url.split("?")[0];
      if (pathname.startsWith("/api/")) {
        return reply.code(404).send({ error: "Endpoint tidak ditemukan." });
      }
      return reply.code(404).send({
        error: "Frontend belum di-build. Jalankan `npm run build` atau dev server web.",
      });
    });
  }

  return app;
}
