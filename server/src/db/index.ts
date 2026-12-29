import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_MIGRATIONS_DIR = path.resolve(__dirname, "../../drizzle");

export type AppDatabase = BetterSQLite3Database<typeof schema>;

export interface DatabaseHandle {
  db: AppDatabase;
  sqlite: Database.Database;
  close: () => void;
}

export function createDatabase(
  databaseUrl: string,
  migrationsDir: string = DEFAULT_MIGRATIONS_DIR,
): DatabaseHandle {
  if (databaseUrl !== ":memory:") {
    fs.mkdirSync(path.dirname(databaseUrl), { recursive: true });
  }

  const sqlite = new Database(databaseUrl);
  if (databaseUrl !== ":memory:") {
    sqlite.pragma("journal_mode = WAL");
  }
  sqlite.pragma("foreign_keys = ON");

  const db = drizzle(sqlite, { schema });

  if (fs.existsSync(migrationsDir)) {
    migrate(db, { migrationsFolder: migrationsDir });
  }

  return {
    db,
    sqlite,
    close: () => sqlite.close(),
  };
}
