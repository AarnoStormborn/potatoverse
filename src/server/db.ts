import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { mkdirSync } from "node:fs";
import path from "node:path";
import * as schema from "./schema";

export type Db = BetterSQLite3Database<typeof schema>;

export function dataDir(): string {
  return path.resolve(/* turbopackIgnore: true */ process.env.POTATOVERSE_DATA_DIR ?? "data");
}
export function uploadsDir(): string {
  return path.join(dataDir(), "uploads");
}

export function createDb(file: string): Db {
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return db;
}

// Cached on globalThis so dev-mode reloads do not open a new connection each time.
const cache = globalThis as unknown as { potatoverseDb?: Db };

export function getDb(): Db {
  if (!cache.potatoverseDb) {
    mkdirSync(dataDir(), { recursive: true });
    cache.potatoverseDb = createDb(path.join(dataDir(), "potatoverse.db"));
  }
  return cache.potatoverseDb;
}
