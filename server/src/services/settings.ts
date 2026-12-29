import { eq, inArray } from "drizzle-orm";
import { decryptSecret, encryptSecret } from "../crypto.js";
import type { AppDatabase } from "../db/index.js";
import { settings } from "../db/schema.js";

export const SETTING_KEYS = {
  YOUTUBE_CLIENT_ID: "youtube_client_id",
  YOUTUBE_CLIENT_SECRET_ENC: "youtube_client_secret_enc",
} as const;

export interface YoutubeSettingsView {
  clientId: string;
  hasClientSecret: boolean;
  redirectUri: string;
  oauthConfigured: boolean;
  oauthPhaseReady: boolean;
}

async function upsertSetting(db: AppDatabase, key: string, value: string): Promise<void> {
  const now = new Date().toISOString();
  await db
    .insert(settings)
    .values({ key, value, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value, updatedAt: now },
    });
}

async function deleteSetting(db: AppDatabase, key: string): Promise<void> {
  await db.delete(settings).where(eq(settings.key, key));
}

export async function getYoutubeSettings(
  db: AppDatabase,
  appUrl: string,
): Promise<YoutubeSettingsView> {
  const rows = await db
    .select()
    .from(settings)
    .where(
      inArray(settings.key, [
        SETTING_KEYS.YOUTUBE_CLIENT_ID,
        SETTING_KEYS.YOUTUBE_CLIENT_SECRET_ENC,
      ]),
    );

  const map = new Map(rows.map((r) => [r.key, r.value]));
  const clientId = map.get(SETTING_KEYS.YOUTUBE_CLIENT_ID) ?? "";
  const hasClientSecret = Boolean(map.get(SETTING_KEYS.YOUTUBE_CLIENT_SECRET_ENC));
  const redirectUri = `${appUrl.replace(/\/+$/, "")}/api/youtube/oauth/callback`;

  return {
    clientId,
    hasClientSecret,
    redirectUri,
    oauthConfigured: Boolean(clientId) && hasClientSecret,
    oauthPhaseReady: false,
  };
}

export async function saveYoutubeSettings(
  db: AppDatabase,
  encryptionKey: string,
  appUrl: string,
  input: {
    clientId: string;
    clientSecret?: string;
    clearClientSecret?: boolean;
  },
): Promise<{ view: YoutubeSettingsView; secretUpdated: boolean }> {
  const trimmedClientId = input.clientId.trim();
  if (trimmedClientId) {
    await upsertSetting(db, SETTING_KEYS.YOUTUBE_CLIENT_ID, trimmedClientId);
  } else {
    await deleteSetting(db, SETTING_KEYS.YOUTUBE_CLIENT_ID);
  }

  let secretUpdated = false;
  if (input.clearClientSecret) {
    await deleteSetting(db, SETTING_KEYS.YOUTUBE_CLIENT_SECRET_ENC);
    secretUpdated = true;
  } else if (input.clientSecret && input.clientSecret.trim().length > 0) {
    const encrypted = encryptSecret(input.clientSecret.trim(), encryptionKey);
    await upsertSetting(db, SETTING_KEYS.YOUTUBE_CLIENT_SECRET_ENC, encrypted);
    secretUpdated = true;
  }

  const view = await getYoutubeSettings(db, appUrl);
  return { view, secretUpdated };
}

export async function getDecryptedYoutubeClientSecret(
  db: AppDatabase,
  encryptionKey: string,
): Promise<string | null> {
  const [row] = await db
    .select()
    .from(settings)
    .where(eq(settings.key, SETTING_KEYS.YOUTUBE_CLIENT_SECRET_ENC))
    .limit(1);

  if (!row?.value) {
    return null;
  }

  return decryptSecret(row.value, encryptionKey);
}
