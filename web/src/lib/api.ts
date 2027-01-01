export interface AuthUser {
  id: number;
  email: string;
}

export type CreatorStatus = "active" | "paused" | "archived";

export interface Creator {
  id: number;
  name: string;
  niche: string;
  notes: string;
  status: CreatorStatus;
  createdAt: string;
  updatedAt: string;
}

export interface YoutubeSettings {
  clientId: string;
  hasClientSecret: boolean;
  redirectUri: string;
  oauthConfigured: boolean;
  oauthPhaseReady: boolean;
}

export interface ConnectedChannel {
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

export interface YoutubeVideoItem {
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

export interface AIHealth {
  ok: boolean;
  configured: boolean;
  baseUrl: string;
  modelDefault: string;
  featureModels: Record<string, string>;
  modelsCount?: number;
  sampleModels?: string[];
  statusCode?: number;
  error?: string;
}

export interface AuditLogItem {
  id: number;
  actor: string;
  action: string;
  entity: string;
  entityId: string | null;
  detail: unknown;
  createdAt: string;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {};
  if (init?.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(path, {
    credentials: "include",
    ...init,
    headers: {
      ...headers,
      ...(init?.headers as Record<string, string> | undefined),
    },
  });

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const data = isJson ? await response.json() : null;

  if (!response.ok) {
    const message =
      (data && typeof data.error === "string" && data.error) ||
      `Permintaan gagal (HTTP ${response.status}).`;
    throw new ApiError(message, response.status);
  }

  return data as T;
}

export const api = {
  getMe: () => request<{ user: AuthUser }>("/api/auth/me"),
  login: (email: string, password: string) =>
    request<{ user: AuthUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  logout: () =>
    request<{ ok: boolean }>("/api/auth/logout", {
      method: "POST",
    }),

  listCreators: () => request<{ creators: Creator[] }>("/api/creators"),
  createCreator: (payload: {
    name: string;
    niche: string;
    notes: string;
    status: CreatorStatus;
  }) =>
    request<{ creator: Creator }>("/api/creators", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateCreator: (
    id: number,
    payload: Partial<{
      name: string;
      niche: string;
      notes: string;
      status: CreatorStatus;
    }>,
  ) =>
    request<{ creator: Creator }>(`/api/creators/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteCreator: (id: number) =>
    request<{ ok: boolean; deletedId: number }>(`/api/creators/${id}`, {
      method: "DELETE",
    }),

  getYoutubeSettings: () => request<{ youtube: YoutubeSettings }>("/api/settings/youtube"),
  saveYoutubeSettings: (payload: {
    clientId: string;
    clientSecret?: string;
    clearClientSecret?: boolean;
  }) =>
    request<{ youtube: YoutubeSettings }>("/api/settings/youtube", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  getYoutubeStatus: () =>
    request<{ channel: ConnectedChannel | null; videosCount: number }>("/api/youtube/status"),
  syncYoutube: () =>
    request<{
      channel: ConnectedChannel;
      syncedVideosCount: number;
      analyticsAvailable: boolean;
    }>("/api/youtube/sync", { method: "POST" }),
  disconnectYoutube: () =>
    request<{ ok: boolean }>("/api/youtube/disconnect", { method: "DELETE" }),
  listYoutubeVideos: () => request<{ videos: YoutubeVideoItem[] }>("/api/youtube/videos"),

  getAiHealth: (force = false) =>
    request<{ ai: AIHealth }>(force ? "/api/ai/health?force=1" : "/api/ai/health"),
  listAuditLogs: (limit = 30) => request<{ logs: AuditLogItem[] }>(`/api/audit-logs?limit=${limit}`),
};
