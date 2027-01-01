import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { eq } from "drizzle-orm";
import { AIService } from "../src/ai/AIService.js";
import { buildApp } from "../src/app.js";
import type { AppConfig } from "../src/config.js";
import { createDatabase, type DatabaseHandle } from "../src/db/index.js";
import { auditLogs, settings } from "../src/db/schema.js";
import { ensureAdminUser } from "../src/db/seed.js";
import {
  getDecryptedYoutubeClientSecret,
  SETTING_KEYS,
} from "../src/services/settings.js";

const testConfig: AppConfig = {
  nodeEnv: "test",
  host: "127.0.0.1",
  port: 3000,
  appUrl: "http://localhost:3000",
  databaseUrl: ":memory:",
  encryptionKey: "kunci-enkripsi-test-32-karakter-minimum-aman",
  adminEmail: "manager@test.local",
  adminPassword: "password-kuat-123",
  ai: {
    baseUrl: "http://127.0.0.1:20128/v1",
    apiKey: "dummy-9router-test-key",
    timeoutMs: 20000,
    models: {
      default: "combo-default",
      skill: "model-skill",
    },
  },
};

function extractSessionCookie(setCookieHeader: string | string[] | undefined): string {
  const cookies = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  const match = cookies.find((c) => c.startsWith("ym_session="));
  if (!match) {
    throw new Error("Cookie ym_session tidak ditemukan.");
  }
  return match.split(";")[0];
}

describe("Fase 0 API integration", () => {
  let dbHandle: DatabaseHandle;
  let app: FastifyInstance;

  beforeEach(async () => {
    dbHandle = createDatabase(":memory:");
    await ensureAdminUser(dbHandle.db, testConfig.adminEmail, testConfig.adminPassword);

    const mockFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({ data: [{ id: "combo-default" }, { id: "model-skill" }] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const ai = new AIService({
      baseUrl: testConfig.ai.baseUrl,
      apiKey: testConfig.ai.apiKey,
      models: testConfig.ai.models,
      fetchImpl: mockFetch,
    });

    app = await buildApp({
      config: testConfig,
      db: dbHandle.db,
      ai,
      logger: false,
      webDistDir: "__nonexistent_dist__",
    });
  });

  afterEach(async () => {
    await app.close();
    dbHandle.close();
  });

  async function loginAsAdmin(): Promise<string> {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: {
        email: testConfig.adminEmail,
        password: testConfig.adminPassword,
      },
    });
    expect(res.statusCode).toBe(200);
    expect(String(res.headers["set-cookie"])).toContain("HttpOnly");
    return extractSessionCookie(res.headers["set-cookie"]);
  }

  it("mengembalikan 401 untuk semua endpoint /api/* selain login tanpa sesi", async () => {
    const endpoints = [
      { method: "GET" as const, url: "/api/auth/me" },
      { method: "POST" as const, url: "/api/auth/logout" },
      { method: "GET" as const, url: "/api/creators" },
      { method: "POST" as const, url: "/api/creators" },
      { method: "GET" as const, url: "/api/settings/youtube" },
      { method: "PUT" as const, url: "/api/settings/youtube" },
      { method: "GET" as const, url: "/api/ai/health" },
      { method: "GET" as const, url: "/api/audit-logs" },
    ];

    for (const ep of endpoints) {
      const res = await app.inject({ method: ep.method, url: ep.url });
      expect(res.statusCode, `${ep.method} ${ep.url}`).toBe(401);
    }
  });

  it("menolak login dengan kata sandi salah dan menerima login yang benar", async () => {
    const badRes = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: {
        email: testConfig.adminEmail,
        password: "salah",
      },
    });
    expect(badRes.statusCode).toBe(401);

    const cookie = await loginAsAdmin();
    const meRes = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie },
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json()).toEqual({
      user: { id: 1, email: testConfig.adminEmail },
    });

    const logoutRes = await app.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: { cookie },
    });
    expect(logoutRes.statusCode).toBe(200);

    const afterLogoutRes = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie },
    });
    expect(afterLogoutRes.statusCode).toBe(401);
  });

  it("mendukung CRUD kreator dan mencatat audit log", async () => {
    const cookie = await loginAsAdmin();

    const createRes = await app.inject({
      method: "POST",
      url: "/api/creators",
      headers: { cookie },
      payload: {
        name: "Budi Tech",
        niche: "Review Gadget",
        notes: "Upload 2x seminggu",
        status: "active",
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json().creator;
    expect(created.name).toBe("Budi Tech");

    const listRes = await app.inject({
      method: "GET",
      url: "/api/creators",
      headers: { cookie },
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().creators).toHaveLength(1);

    const updateRes = await app.inject({
      method: "PATCH",
      url: `/api/creators/${created.id}`,
      headers: { cookie },
      payload: {
        status: "paused",
        notes: "Sedang libur produksi",
      },
    });
    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.json().creator.status).toBe("paused");

    const deleteRes = await app.inject({
      method: "DELETE",
      url: `/api/creators/${created.id}`,
      headers: { cookie },
    });
    expect(deleteRes.statusCode).toBe(200);

    const afterDeleteRes = await app.inject({
      method: "GET",
      url: "/api/creators",
      headers: { cookie },
    });
    expect(afterDeleteRes.json().creators).toHaveLength(0);

    const logs = await dbHandle.db.select().from(auditLogs);
    const actions = logs.map((l) => l.action);
    expect(actions).toContain("creator.create");
    expect(actions).toContain("creator.update");
    expect(actions).toContain("creator.delete");
  });

  it("menyimpan Client ID dan mengenkripsi Client Secret YouTube di DB tanpa membocorkannya", async () => {
    const cookie = await loginAsAdmin();
    const rawSecret = "contoh-youtube-secret-dummy";

    const putRes = await app.inject({
      method: "PUT",
      url: "/api/settings/youtube",
      headers: { cookie },
      payload: {
        clientId: "12345.apps.googleusercontent.com",
        clientSecret: rawSecret,
      },
    });
    expect(putRes.statusCode).toBe(200);
    const bodyText = putRes.body;
    expect(bodyText).not.toContain(rawSecret);
    expect(putRes.json().youtube).toMatchObject({
      clientId: "12345.apps.googleusercontent.com",
      hasClientSecret: true,
      oauthConfigured: true,
      redirectUri: "http://localhost:3000/api/youtube/oauth/callback",
    });

    const [row] = await dbHandle.db
      .select()
      .from(settings)
      .where(eq(settings.key, SETTING_KEYS.YOUTUBE_CLIENT_SECRET_ENC));
    expect(row).toBeDefined();
    expect(row.value).not.toContain(rawSecret);
    expect(row.value.startsWith("v1:")).toBe(true);

    const decrypted = await getDecryptedYoutubeClientSecret(
      dbHandle.db,
      testConfig.encryptionKey,
    );
    expect(decrypted).toBe(rawSecret);
  });

  it("endpoint /api/ai/health menampilkan status 9router tanpa membocorkan AI_API_KEY", async () => {
    const cookie = await loginAsAdmin();

    const res = await app.inject({
      method: "GET",
      url: "/api/ai/health",
      headers: { cookie },
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).not.toContain(testConfig.ai.apiKey);
    expect(res.json().ai).toMatchObject({
      ok: true,
      configured: true,
      modelsCount: 2,
      modelDefault: "combo-default",
    });
  });
});
