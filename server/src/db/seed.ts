import argon2 from "argon2";
import { count } from "drizzle-orm";
import type { AppDatabase } from "./index.js";
import { users } from "./schema.js";

export async function ensureAdminUser(
  db: AppDatabase,
  email: string,
  password: string,
): Promise<{ created: boolean; email: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  const [{ value }] = await db.select({ value: count() }).from(users);

  if (value > 0) {
    return { created: false, email: normalizedEmail };
  }

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  await db.insert(users).values({
    email: normalizedEmail,
    passwordHash,
  });

  return { created: true, email: normalizedEmail };
}
