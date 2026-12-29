import argon2 from "argon2";
import { eq } from "drizzle-orm";
import { generateSessionToken, hashToken } from "../crypto.js";
import type { AppDatabase } from "../db/index.js";
import { sessions, users } from "../db/schema.js";

export const SESSION_COOKIE_NAME = "ym_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface AuthenticatedUser {
  id: number;
  email: string;
}

export async function authenticateUser(
  db: AppDatabase,
  email: string,
  password: string,
): Promise<AuthenticatedUser | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (!user) {
    return null;
  }

  const valid = await argon2.verify(user.passwordHash, password);
  if (!valid) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
  };
}

export async function createSession(
  db: AppDatabase,
  userId: number,
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt: expiresAt.toISOString(),
  });

  return { token, expiresAt };
}

export async function getSessionUser(
  db: AppDatabase,
  token: string,
): Promise<AuthenticatedUser | null> {
  if (!token) {
    return null;
  }

  const tokenHash = hashToken(token);
  const [row] = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      userId: users.id,
      email: users.email,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.tokenHash, tokenHash))
    .limit(1);

  if (!row) {
    return null;
  }

  if (Date.parse(row.expiresAt) <= Date.now()) {
    await db.delete(sessions).where(eq(sessions.id, row.sessionId));
    return null;
  }

  return {
    id: row.userId,
    email: row.email,
  };
}

export async function deleteSession(db: AppDatabase, token: string): Promise<void> {
  if (!token) return;
  const tokenHash = hashToken(token);
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}
