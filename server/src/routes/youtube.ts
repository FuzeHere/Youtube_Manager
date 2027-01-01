import { count } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { generateSessionToken } from "../crypto.js";
import { videos } from "../db/schema.js";
import { logAudit } from "../services/audit.js";
import {
  buildYoutubeAuthUrl,
  disconnectChannel,
  exchangeCodeForTokens,
  fetchMyChannel,
  getConnectedChannel,
  getYoutubeOAuthCredentials,
  listSyncedVideos,
  syncChannelAndVideos,
  upsertConnectedChannel,
} from "../services/youtube.js";

const OAUTH_STATE_COOKIE = "ym_yt_oauth_state";

export async function youtubeRoutes(
  app: FastifyInstance,
  options: { fetchImpl?: typeof fetch } = {},
): Promise<void> {
  const fetchImpl = options.fetchImpl ?? fetch;

  app.get("/api/youtube/status", async () => {
    const channel = await getConnectedChannel(app.db);
    const [{ value: videosCount }] = await app.db.select({ value: count() }).from(videos);
    return { channel, videosCount };
  });

  app.get("/api/youtube/oauth/start", async (_request, reply) => {
    const creds = await getYoutubeOAuthCredentials(app.db, app.config.encryptionKey);
    if (!creds) {
      return reply.code(400).send({
        error: "Client ID dan Client Secret YouTube belum disimpan di Pengaturan.",
      });
    }

    const state = generateSessionToken();
    const redirectUri = `${app.config.appUrl}/api/youtube/oauth/callback`;
    const authUrl = buildYoutubeAuthUrl({
      clientId: creds.clientId,
      redirectUri,
      state,
    });

    reply.setCookie(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: "lax",
      secure: app.config.nodeEnv === "production",
      path: "/",
      maxAge: 600,
    });

    return reply.redirect(authUrl);
  });

  app.get("/api/youtube/oauth/callback", async (request, reply) => {
    const query = request.query as { code?: string; state?: string; error?: string };
    const savedState = request.cookies[OAUTH_STATE_COOKIE];
    reply.clearCookie(OAUTH_STATE_COOKIE, { path: "/" });

    if (query.error) {
      return reply.redirect(
        `/?tab=settings&yt=error&reason=${encodeURIComponent(query.error)}`,
      );
    }

    if (!query.code || !query.state || !savedState || query.state !== savedState) {
      return reply.redirect(
        `/?tab=settings&yt=error&reason=${encodeURIComponent("Sesi OAuth tidak valid atau kedaluwarsa.")}`,
      );
    }

    const creds = await getYoutubeOAuthCredentials(app.db, app.config.encryptionKey);
    if (!creds) {
      return reply.redirect(
        `/?tab=settings&yt=error&reason=${encodeURIComponent("Kredensial OAuth belum diatur.")}`,
      );
    }

    try {
      const redirectUri = `${app.config.appUrl}/api/youtube/oauth/callback`;
      const tokens = await exchangeCodeForTokens({
        code: query.code,
        clientId: creds.clientId,
        clientSecret: creds.clientSecret,
        redirectUri,
        fetchImpl,
      });

      const channelInfo = await fetchMyChannel(tokens.accessToken, fetchImpl);
      const connected = await upsertConnectedChannel(app.db, app.config.encryptionKey, {
        channelInfo,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresIn: tokens.expiresIn,
        scopes: tokens.scopes,
      });

      let syncedVideosCount = 0;
      try {
        const syncRes = await syncChannelAndVideos(
          app.db,
          app.config.encryptionKey,
          fetchImpl,
        );
        syncedVideosCount = syncRes.syncedVideosCount;
      } catch {
        // biarkan koneksi tetap sukses meskipun sync awal gagal sementara
      }

      await logAudit(app.db, {
        actor: request.user!.email,
        action: "youtube.connect",
        entity: "youtube_channel",
        entityId: connected.channelId,
        detail: {
          channelTitle: connected.channelTitle,
          syncedVideosCount,
        },
      });

      return reply.redirect("/?tab=settings&yt=connected");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal menghubungkan channel YouTube.";
      return reply.redirect(`/?tab=settings&yt=error&reason=${encodeURIComponent(message)}`);
    }
  });

  app.post("/api/youtube/sync", async (request, reply) => {
    try {
      const result = await syncChannelAndVideos(app.db, app.config.encryptionKey, fetchImpl);

      await logAudit(app.db, {
        actor: request.user!.email,
        action: "youtube.sync",
        entity: "youtube_channel",
        entityId: result.channel.channelId,
        detail: {
          syncedVideosCount: result.syncedVideosCount,
          analyticsAvailable: result.analyticsAvailable,
        },
      });

      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal menyinkronkan data YouTube.";
      return reply.code(400).send({ error: message });
    }
  });

  app.delete("/api/youtube/disconnect", async (request) => {
    const current = await getConnectedChannel(app.db);
    await disconnectChannel(app.db);

    await logAudit(app.db, {
      actor: request.user!.email,
      action: "youtube.disconnect",
      entity: "youtube_channel",
      entityId: current?.channelId ?? null,
    });

    return { ok: true };
  });

  app.get("/api/youtube/videos", async () => {
    const items = await listSyncedVideos(app.db, 50);
    return { videos: items };
  });
}
