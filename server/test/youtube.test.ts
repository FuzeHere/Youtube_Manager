import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { AIService } from "../src/ai/AIService.js";
import { buildApp } from "../src/app.js";
import type { AppConfig } from "../src/config.js";
import { createDatabase, type DatabaseHandle } from "../src/db/index.js";
import { videos, youtubeChannels } from "../src/db/schema.js";
import { ensureAdminUser } from "../src/db/seed.js";
import { buildYoutubeAuthUrl, parseIsoDurationToSeconds } from "../src/services/youtube.js";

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
    models: { default: "combo-default" },
  },
};

function getCookie(setCookie: string | string[] | undefined, name: string): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const found = list.find((c) => c.startsWith(`${name}=`));
  if (!found) throw new Error(`Cookie ${name} tidak ditemukan`);
  return found.split(";")[0];
}

describe("YouTube OAuth & Sync (Fase 2)", () => {
  let dbHandle: DatabaseHandle;
  let app: FastifyInstance;

  beforeEach(async () => {
    dbHandle = createDatabase(":memory:");
    await ensureAdminUser(dbHandle.db, testConfig.adminEmail, testConfig.adminPassword);

    const mockYoutubeFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);

      if (url.includes("oauth2.googleapis.com/token")) {
        return new Response(
          JSON.stringify({
            access_token: "dummy-yt-access-token",
            refresh_token: "dummy-yt-refresh-token",
            expires_in: 3600,
            scope: "https://www.googleapis.com/auth/youtube.readonly",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (url.includes("/youtube/v3/channels")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: "UC1234567890",
                snippet: {
                  title: "Channel Pribadi Demo",
                  customUrl: "@channeldemo",
                  thumbnails: { high: { url: "https://example.com/ch.jpg" } },
                },
                statistics: {
                  subscriberCount: "1250",
                  videoCount: "12",
                  viewCount: "54000",
                },
                contentDetails: {
                  relatedPlaylists: { uploads: "UU1234567890" },
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (url.includes("/youtube/v3/playlistItems")) {
        return new Response(
          JSON.stringify({
            items: [
              { contentDetails: { videoId: "vid-1", videoPublishedAt: "2026-12-01T10:00:00Z" } },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (url.includes("/youtube/v3/videos")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: "vid-1",
                snippet: {
                  title: "Cara Mengatur Workflow Editing",
                  description: "Deskripsi video",
                  publishedAt: "2026-12-01T10:00:00Z",
                  thumbnails: { high: { url: "https://example.com/v1.jpg" } },
                },
                contentDetails: { duration: "PT8M15S" },
                statistics: {
                  viewCount: "4200",
                  likeCount: "310",
                  commentCount: "45",
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (url.includes("youtubeanalytics.googleapis.com/v2/reports")) {
        return new Response(
          JSON.stringify({
            columnHeaders: [
              { name: "video" },
              { name: "views" },
              { name: "estimatedMinutesWatched" },
              { name: "averageViewDuration" },
              { name: "averageViewPercentage" },
            ],
            rows: [["vid-1", 4200, 15200, 220, 44]],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      return new Response("Not found", { status: 404 });
    }) as unknown as typeof fetch;

    const ai = new AIService({
      baseUrl: testConfig.ai.baseUrl,
      apiKey: testConfig.ai.apiKey,
      models: testConfig.ai.models,
      fetchImpl: vi.fn(async () => new Response(JSON.stringify({ data: [] }))) as unknown as typeof fetch,
    });

    app = await buildApp({
      config: testConfig,
      db: dbHandle.db,
      ai,
      youtubeFetch: mockYoutubeFetch,
      logger: false,
      webDistDir: "__nonexistent_dist__",
    });
  });

  afterEach(async () => {
    await app.close();
    dbHandle.close();
  });

  it("parseIsoDurationToSeconds dan buildYoutubeAuthUrl bekerja sesuai format", () => {
    expect(parseIsoDurationToSeconds("PT1H2M3S")).toBe(3723);
    expect(parseIsoDurationToSeconds("PT8M15S")).toBe(495);
    expect(parseIsoDurationToSeconds("PT45S")).toBe(45);
    expect(parseIsoDurationToSeconds("")).toBe(0);

    const authUrl = buildYoutubeAuthUrl({
      clientId: "abc.apps.googleusercontent.com",
      redirectUri: "http://localhost:3000/api/youtube/oauth/callback",
      state: "state-123",
    });
    expect(authUrl).toContain("accounts.google.com/o/oauth2/v2/auth");
    expect(authUrl).toContain("access_type=offline");
    expect(authUrl).toContain("state=state-123");
  });

  it("alur OAuth start → callback mengenkripsi token, sync video + analytics, dan tidak membocorkan token", async () => {
    const loginRes = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: testConfig.adminEmail, password: testConfig.adminPassword },
    });
    const sessionCookie = getCookie(loginRes.headers["set-cookie"], "ym_session");

    await app.inject({
      method: "PUT",
      url: "/api/settings/youtube",
      headers: { cookie: sessionCookie },
      payload: {
        clientId: "12345.apps.googleusercontent.com",
        clientSecret: "secret-dummy-oauth",
      },
    });

    const startRes = await app.inject({
      method: "GET",
      url: "/api/youtube/oauth/start",
      headers: { cookie: sessionCookie },
    });
    expect(startRes.statusCode).toBe(302);
    const location = String(startRes.headers.location);
    expect(location).toContain("accounts.google.com/o/oauth2/v2/auth");
    const stateCookie = getCookie(startRes.headers["set-cookie"], "ym_yt_oauth_state");
    const stateVal = stateCookie.split("=")[1];

    const callbackRes = await app.inject({
      method: "GET",
      url: `/api/youtube/oauth/callback?code=auth-code-1&state=${stateVal}`,
      headers: { cookie: `${sessionCookie}; ${stateCookie}` },
    });
    expect(callbackRes.statusCode).toBe(302);
    expect(callbackRes.headers.location).toBe("/?tab=settings&yt=connected");

    const statusRes = await app.inject({
      method: "GET",
      url: "/api/youtube/status",
      headers: { cookie: sessionCookie },
    });
    expect(statusRes.statusCode).toBe(200);
    expect(statusRes.body).not.toContain("dummy-yt-access-token");
    expect(statusRes.body).not.toContain("dummy-yt-refresh-token");
    expect(statusRes.json()).toMatchObject({
      channel: {
        channelId: "UC1234567890",
        channelTitle: "Channel Pribadi Demo",
        subscriberCount: 1250,
      },
      videosCount: 1,
    });

    // Pastikan token terenkripsi di DB
    const [dbChannel] = await dbHandle.db.select().from(youtubeChannels);
    expect(dbChannel.accessTokenEnc.startsWith("v1:")).toBe(true);
    expect(dbChannel.accessTokenEnc).not.toContain("dummy-yt-access-token");
    expect(dbChannel.refreshTokenEnc.startsWith("v1:")).toBe(true);

    const videosRes = await app.inject({
      method: "GET",
      url: "/api/youtube/videos",
      headers: { cookie: sessionCookie },
    });
    expect(videosRes.statusCode).toBe(200);
    expect(videosRes.json().videos[0]).toMatchObject({
      youtubeVideoId: "vid-1",
      durationSec: 495,
      views: 4200,
      likes: 310,
      commentsCount: 45,
      watchMinutes: 15200,
      avgViewDurationSec: 220,
      avgViewPercentage: 44,
    });

    // Disconnect menghapus channel & cache video
    const discRes = await app.inject({
      method: "DELETE",
      url: "/api/youtube/disconnect",
      headers: { cookie: sessionCookie },
    });
    expect(discRes.statusCode).toBe(200);
    expect(await dbHandle.db.select().from(youtubeChannels)).toHaveLength(0);
    expect(await dbHandle.db.select().from(videos)).toHaveLength(0);
  });
});
