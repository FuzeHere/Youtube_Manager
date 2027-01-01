import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { decryptSecret, encryptSecret } from "../crypto.js";
import type { AppDatabase } from "../db/index.js";
import { settings, videos, youtubeChannels } from "../db/schema.js";
import { getDecryptedYoutubeClientSecret, SETTING_KEYS } from "./settings.js";

export const YOUTUBE_SCOPES = [
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/yt-analytics.readonly",
] as const;

export interface ConnectedChannelView {
  id: number;
  channelId: string;
  channelTitle: string;
  channelHandle: string;
  thumbnailUrl: string;
  subscriberCount: number;
  videoCount: number;
  viewCount: number;
  scopes: string;
  lastSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface YoutubeVideoView {
  id: number;
  youtubeVideoId: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  publishedAt: string;
  durationSec: number;
  views: number;
  likes: number;
  commentsCount: number;
  watchMinutes: number;
  avgViewDurationSec: number;
  avgViewPercentage: number;
  syncedAt: string;
}

export interface YoutubeChannelInfo {
  channelId: string;
  channelTitle: string;
  channelHandle: string;
  thumbnailUrl: string;
  subscriberCount: number;
  videoCount: number;
  viewCount: number;
  uploadsPlaylistId: string;
}

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().optional(),
  expires_in: z.number().int().positive().default(3600),
  scope: z.string().optional(),
});

const channelsResponseSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        snippet: z.object({
          title: z.string().default(""),
          customUrl: z.string().optional(),
          thumbnails: z
            .object({
              high: z.object({ url: z.string() }).optional(),
              medium: z.object({ url: z.string() }).optional(),
              default: z.object({ url: z.string() }).optional(),
            })
            .optional(),
        }),
        statistics: z
          .object({
            subscriberCount: z.string().optional(),
            videoCount: z.string().optional(),
            viewCount: z.string().optional(),
          })
          .optional(),
        contentDetails: z
          .object({
            relatedPlaylists: z
              .object({
                uploads: z.string().optional(),
              })
              .optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

const playlistItemsResponseSchema = z.object({
  items: z
    .array(
      z.object({
        contentDetails: z
          .object({
            videoId: z.string().optional(),
            videoPublishedAt: z.string().optional(),
          })
          .optional(),
        snippet: z
          .object({
            resourceId: z
              .object({
                videoId: z.string().optional(),
              })
              .optional(),
            publishedAt: z.string().optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

const videosResponseSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        snippet: z.object({
          title: z.string().default(""),
          description: z.string().optional(),
          publishedAt: z.string().default(""),
          thumbnails: z
            .object({
              maxres: z.object({ url: z.string() }).optional(),
              standard: z.object({ url: z.string() }).optional(),
              high: z.object({ url: z.string() }).optional(),
              medium: z.object({ url: z.string() }).optional(),
              default: z.object({ url: z.string() }).optional(),
            })
            .optional(),
        }),
        contentDetails: z
          .object({
            duration: z.string().optional(),
          })
          .optional(),
        statistics: z
          .object({
            viewCount: z.string().optional(),
            likeCount: z.string().optional(),
            commentCount: z.string().optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

const analyticsResponseSchema = z.object({
  columnHeaders: z
    .array(
      z.object({
        name: z.string(),
      }),
    )
    .optional(),
  rows: z.array(z.array(z.union([z.string(), z.number()]))).optional(),
});

function toInt(val: string | number | undefined): number {
  if (typeof val === "number") return Number.isFinite(val) ? Math.round(val) : 0;
  if (!val) return 0;
  const parsed = Number.parseFloat(val);
  return Number.isFinite(parsed) ? Math.round(parsed) : 0;
}

export function parseIsoDurationToSeconds(iso: string | undefined): number {
  if (!iso) return 0;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return 0;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  return hours * 3600 + minutes * 60 + seconds;
}

export function buildYoutubeAuthUrl(input: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", YOUTUBE_SCOPES.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", input.state);
  return url.toString();
}

export async function getYoutubeOAuthCredentials(
  db: AppDatabase,
  encryptionKey: string,
): Promise<{ clientId: string; clientSecret: string } | null> {
  const [clientIdRow] = await db
    .select()
    .from(settings)
    .where(eq(settings.key, SETTING_KEYS.YOUTUBE_CLIENT_ID))
    .limit(1);
  const clientId = clientIdRow?.value?.trim() ?? "";
  const clientSecret = await getDecryptedYoutubeClientSecret(db, encryptionKey);
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export async function exchangeCodeForTokens(input: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  scopes: string;
}> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const body = new URLSearchParams({
    code: input.code,
    client_id: input.clientId,
    client_secret: input.clientSecret,
    redirect_uri: input.redirectUri,
    grant_type: "authorization_code",
  });

  const res = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!res.ok) {
    throw new Error(`Google gagal menukar kode OAuth (HTTP ${res.status}).`);
  }

  const parsed = tokenResponseSchema.parse(await res.json());
  return {
    accessToken: parsed.access_token,
    refreshToken: parsed.refresh_token ?? "",
    expiresIn: parsed.expires_in,
    scopes: parsed.scope ?? YOUTUBE_SCOPES.join(" "),
  };
}

export async function refreshAccessToken(input: {
  refreshToken: string;
  clientId: string;
  clientSecret: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  accessToken: string;
  expiresIn: number;
  scopes?: string;
}> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const body = new URLSearchParams({
    refresh_token: input.refreshToken,
    client_id: input.clientId,
    client_secret: input.clientSecret,
    grant_type: "refresh_token",
  });

  const res = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!res.ok) {
    throw new Error(`Gagal memperbarui token YouTube (HTTP ${res.status}).`);
  }

  const parsed = tokenResponseSchema.parse(await res.json());
  return {
    accessToken: parsed.access_token,
    expiresIn: parsed.expires_in,
    scopes: parsed.scope,
  };
}

export async function fetchMyChannel(
  accessToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<YoutubeChannelInfo> {
  const url =
    "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true";
  const res = await fetchImpl(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });

  if (!res.ok) {
    throw new Error(`Gagal mengambil data channel YouTube (HTTP ${res.status}).`);
  }

  const parsed = channelsResponseSchema.parse(await res.json());
  const item = parsed.items?.[0];
  if (!item) {
    throw new Error("Tidak ada channel YouTube yang ditemukan pada akun Google ini.");
  }

  const thumbnailUrl =
    item.snippet.thumbnails?.high?.url ??
    item.snippet.thumbnails?.medium?.url ??
    item.snippet.thumbnails?.default?.url ??
    "";

  return {
    channelId: item.id,
    channelTitle: item.snippet.title || "Channel Tanpa Nama",
    channelHandle: item.snippet.customUrl ?? "",
    thumbnailUrl,
    subscriberCount: toInt(item.statistics?.subscriberCount),
    videoCount: toInt(item.statistics?.videoCount),
    viewCount: toInt(item.statistics?.viewCount),
    uploadsPlaylistId: item.contentDetails?.relatedPlaylists?.uploads ?? "",
  };
}

function toChannelView(row: typeof youtubeChannels.$inferSelect): ConnectedChannelView {
  return {
    id: row.id,
    channelId: row.channelId,
    channelTitle: row.channelTitle,
    channelHandle: row.channelHandle,
    thumbnailUrl: row.thumbnailUrl,
    subscriberCount: row.subscriberCount,
    videoCount: row.videoCount,
    viewCount: row.viewCount,
    scopes: row.scopes,
    lastSyncedAt: row.lastSyncedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function upsertConnectedChannel(
  db: AppDatabase,
  encryptionKey: string,
  input: {
    channelInfo: YoutubeChannelInfo;
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    scopes: string;
  },
): Promise<ConnectedChannelView> {
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + input.expiresIn * 1000).toISOString();
  const accessTokenEnc = encryptSecret(input.accessToken, encryptionKey);

  const existingRows = await db.select().from(youtubeChannels);
  const sameChannel = existingRows.find((r) => r.channelId === input.channelInfo.channelId);

  if (existingRows.length > 0 && !sameChannel) {
    // Personal manager hanya untuk 1 channel pribadi
    await db.delete(videos);
    await db.delete(youtubeChannels);
  }

  const refreshTokenEnc = input.refreshToken
    ? encryptSecret(input.refreshToken, encryptionKey)
    : (sameChannel?.refreshTokenEnc ?? "");

  if (sameChannel) {
    const [updated] = await db
      .update(youtubeChannels)
      .set({
        channelTitle: input.channelInfo.channelTitle,
        channelHandle: input.channelInfo.channelHandle,
        thumbnailUrl: input.channelInfo.thumbnailUrl,
        subscriberCount: input.channelInfo.subscriberCount,
        videoCount: input.channelInfo.videoCount,
        viewCount: input.channelInfo.viewCount,
        uploadsPlaylistId: input.channelInfo.uploadsPlaylistId,
        accessTokenEnc,
        refreshTokenEnc,
        expiresAt,
        scopes: input.scopes,
        updatedAt: nowIso,
      })
      .where(eq(youtubeChannels.id, sameChannel.id))
      .returning();
    return toChannelView(updated);
  }

  const [inserted] = await db
    .insert(youtubeChannels)
    .values({
      channelId: input.channelInfo.channelId,
      channelTitle: input.channelInfo.channelTitle,
      channelHandle: input.channelInfo.channelHandle,
      thumbnailUrl: input.channelInfo.thumbnailUrl,
      subscriberCount: input.channelInfo.subscriberCount,
      videoCount: input.channelInfo.videoCount,
      viewCount: input.channelInfo.viewCount,
      uploadsPlaylistId: input.channelInfo.uploadsPlaylistId,
      accessTokenEnc,
      refreshTokenEnc,
      expiresAt,
      scopes: input.scopes,
      createdAt: nowIso,
      updatedAt: nowIso,
    })
    .returning();

  return toChannelView(inserted);
}

export async function getConnectedChannel(
  db: AppDatabase,
): Promise<ConnectedChannelView | null> {
  const [row] = await db.select().from(youtubeChannels).limit(1);
  return row ? toChannelView(row) : null;
}

export async function disconnectChannel(db: AppDatabase): Promise<void> {
  await db.delete(videos);
  await db.delete(youtubeChannels);
}

export async function getValidAccessToken(
  db: AppDatabase,
  encryptionKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ accessToken: string; channelRow: typeof youtubeChannels.$inferSelect }> {
  const [channelRow] = await db.select().from(youtubeChannels).limit(1);
  if (!channelRow) {
    throw new Error("Belum ada channel YouTube yang terhubung.");
  }

  const expiresMs = Date.parse(channelRow.expiresAt);
  const stillValid = Number.isFinite(expiresMs) && expiresMs > Date.now() + 120_000;
  if (stillValid) {
    return {
      accessToken: decryptSecret(channelRow.accessTokenEnc, encryptionKey),
      channelRow,
    };
  }

  if (!channelRow.refreshTokenEnc) {
    throw new Error(
      "Token YouTube kedaluwarsa dan tidak ada refresh token. Hubungkan ulang channel di Pengaturan.",
    );
  }

  const creds = await getYoutubeOAuthCredentials(db, encryptionKey);
  if (!creds) {
    throw new Error("Kredensial OAuth YouTube belum diatur.");
  }

  const refreshToken = decryptSecret(channelRow.refreshTokenEnc, encryptionKey);
  const refreshed = await refreshAccessToken({
    refreshToken,
    clientId: creds.clientId,
    clientSecret: creds.clientSecret,
    fetchImpl,
  });

  const now = new Date();
  const newExpiresAt = new Date(now.getTime() + refreshed.expiresIn * 1000).toISOString();
  const newAccessTokenEnc = encryptSecret(refreshed.accessToken, encryptionKey);

  const [updated] = await db
    .update(youtubeChannels)
    .set({
      accessTokenEnc: newAccessTokenEnc,
      expiresAt: newExpiresAt,
      scopes: refreshed.scopes ?? channelRow.scopes,
      updatedAt: now.toISOString(),
    })
    .where(eq(youtubeChannels.id, channelRow.id))
    .returning();

  return {
    accessToken: refreshed.accessToken,
    channelRow: updated,
  };
}

export async function syncChannelAndVideos(
  db: AppDatabase,
  encryptionKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{
  channel: ConnectedChannelView;
  syncedVideosCount: number;
  analyticsAvailable: boolean;
}> {
  const { accessToken, channelRow } = await getValidAccessToken(db, encryptionKey, fetchImpl);
  const channelInfo = await fetchMyChannel(accessToken, fetchImpl);
  const nowIso = new Date().toISOString();

  const [updatedChannel] = await db
    .update(youtubeChannels)
    .set({
      channelTitle: channelInfo.channelTitle,
      channelHandle: channelInfo.channelHandle,
      thumbnailUrl: channelInfo.thumbnailUrl,
      subscriberCount: channelInfo.subscriberCount,
      videoCount: channelInfo.videoCount,
      viewCount: channelInfo.viewCount,
      uploadsPlaylistId: channelInfo.uploadsPlaylistId,
      lastSyncedAt: nowIso,
      updatedAt: nowIso,
    })
    .where(eq(youtubeChannels.id, channelRow.id))
    .returning();

  if (!channelInfo.uploadsPlaylistId) {
    return {
      channel: toChannelView(updatedChannel),
      syncedVideosCount: 0,
      analyticsAvailable: false,
    };
  }

  const playlistUrl = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
  playlistUrl.searchParams.set("part", "snippet,contentDetails");
  playlistUrl.searchParams.set("playlistId", channelInfo.uploadsPlaylistId);
  playlistUrl.searchParams.set("maxResults", "50");

  const playlistRes = await fetchImpl(playlistUrl.toString(), {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });

  if (!playlistRes.ok) {
    throw new Error(`Gagal mengambil daftar upload YouTube (HTTP ${playlistRes.status}).`);
  }

  const playlistData = playlistItemsResponseSchema.parse(await playlistRes.json());
  const videoIds = Array.from(
    new Set(
      (playlistData.items ?? [])
        .map((it) => it.contentDetails?.videoId ?? it.snippet?.resourceId?.videoId ?? "")
        .filter((id) => id.length > 0),
    ),
  ).slice(0, 50);

  if (videoIds.length === 0) {
    return {
      channel: toChannelView(updatedChannel),
      syncedVideosCount: 0,
      analyticsAvailable: false,
    };
  }

  const videosUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
  videosUrl.searchParams.set("part", "snippet,statistics,contentDetails");
  videosUrl.searchParams.set("id", videoIds.join(","));

  const videosRes = await fetchImpl(videosUrl.toString(), {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });

  if (!videosRes.ok) {
    throw new Error(`Gagal mengambil detail metrik video (HTTP ${videosRes.status}).`);
  }

  const videosData = videosResponseSchema.parse(await videosRes.json());
  const items = videosData.items ?? [];

  // Best-effort: ambil metrik tambahan dari YouTube Analytics API
  const analyticsByVideo = new Map<
    string,
    { watchMinutes: number; avgViewDurationSec: number; avgViewPercentage: number; views?: number }
  >();
  let analyticsAvailable = false;

  try {
    const endDate = nowIso.slice(0, 10);
    const analyticsUrl = new URL("https://youtubeanalytics.googleapis.com/v2/reports");
    analyticsUrl.searchParams.set("ids", "channel==MINE");
    analyticsUrl.searchParams.set("startDate", "2020-01-01");
    analyticsUrl.searchParams.set("endDate", endDate);
    analyticsUrl.searchParams.set(
      "metrics",
      "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage",
    );
    analyticsUrl.searchParams.set("dimensions", "video");
    analyticsUrl.searchParams.set("filters", `video==${videoIds.join(",")}`);

    const analyticsRes = await fetchImpl(analyticsUrl.toString(), {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });

    if (analyticsRes.ok) {
      const parsedAnalytics = analyticsResponseSchema.safeParse(await analyticsRes.json());
      if (parsedAnalytics.success) {
        analyticsAvailable = true;
        const headers = (parsedAnalytics.data.columnHeaders ?? []).map((h) => h.name);
        const videoIdx = headers.indexOf("video");
        const viewsIdx = headers.indexOf("views");
        const watchIdx = headers.indexOf("estimatedMinutesWatched");
        const avdIdx = headers.indexOf("averageViewDuration");
        const avpIdx = headers.indexOf("averageViewPercentage");

        for (const row of parsedAnalytics.data.rows ?? []) {
          const vid = videoIdx >= 0 ? String(row[videoIdx] ?? "") : "";
          if (!vid) continue;
          analyticsByVideo.set(vid, {
            views: viewsIdx >= 0 ? toInt(row[viewsIdx]) : undefined,
            watchMinutes: watchIdx >= 0 ? toInt(row[watchIdx]) : 0,
            avgViewDurationSec: avdIdx >= 0 ? toInt(row[avdIdx]) : 0,
            avgViewPercentage: avpIdx >= 0 ? toInt(row[avpIdx]) : 0,
          });
        }
      }
    }
  } catch {
    analyticsAvailable = false;
  }

  for (const item of items) {
    const thumb =
      item.snippet.thumbnails?.maxres?.url ??
      item.snippet.thumbnails?.standard?.url ??
      item.snippet.thumbnails?.high?.url ??
      item.snippet.thumbnails?.medium?.url ??
      item.snippet.thumbnails?.default?.url ??
      "";
    const stats = analyticsByVideo.get(item.id);
    const views = toInt(item.statistics?.viewCount) || (stats?.views ?? 0);
    const likes = toInt(item.statistics?.likeCount);
    const commentsCount = toInt(item.statistics?.commentCount);
    const durationSec = parseIsoDurationToSeconds(item.contentDetails?.duration);
    const watchMinutes = stats?.watchMinutes ?? 0;
    const avgViewDurationSec = stats?.avgViewDurationSec ?? 0;
    const avgViewPercentage = stats?.avgViewPercentage ?? 0;

    await db
      .insert(videos)
      .values({
        youtubeVideoId: item.id,
        title: item.snippet.title || "Video Tanpa Judul",
        description: item.snippet.description ?? "",
        thumbnailUrl: thumb,
        publishedAt: item.snippet.publishedAt || nowIso,
        durationSec,
        views,
        likes,
        commentsCount,
        watchMinutes,
        avgViewDurationSec,
        avgViewPercentage,
        metricsJson: JSON.stringify({
          analyticsAvailable,
          rawStats: item.statistics ?? {},
          analytics: stats ?? null,
        }),
        syncedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      .onConflictDoUpdate({
        target: videos.youtubeVideoId,
        set: {
          title: item.snippet.title || "Video Tanpa Judul",
          description: item.snippet.description ?? "",
          thumbnailUrl: thumb,
          publishedAt: item.snippet.publishedAt || nowIso,
          durationSec,
          views,
          likes,
          commentsCount,
          watchMinutes,
          avgViewDurationSec,
          avgViewPercentage,
          metricsJson: JSON.stringify({
            analyticsAvailable,
            rawStats: item.statistics ?? {},
            analytics: stats ?? null,
          }),
          syncedAt: nowIso,
          updatedAt: nowIso,
        },
      });
  }

  return {
    channel: toChannelView(updatedChannel),
    syncedVideosCount: items.length,
    analyticsAvailable,
  };
}

export async function listSyncedVideos(
  db: AppDatabase,
  limit = 50,
): Promise<YoutubeVideoView[]> {
  const rows = await db
    .select()
    .from(videos)
    .orderBy(desc(videos.publishedAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    youtubeVideoId: row.youtubeVideoId,
    title: row.title,
    description: row.description,
    thumbnailUrl: row.thumbnailUrl,
    publishedAt: row.publishedAt,
    durationSec: row.durationSec,
    views: row.views,
    likes: row.likes,
    commentsCount: row.commentsCount,
    watchMinutes: row.watchMinutes,
    avgViewDurationSec: row.avgViewDurationSec,
    avgViewPercentage: row.avgViewPercentage,
    syncedAt: row.syncedAt,
  }));
}
