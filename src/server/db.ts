// Turso (libSQL, which is SQLite). Without TURSO_DATABASE_URL a local file is used.
import { createClient, type ResultSet } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { mkdirSync } from "node:fs";
import path from "node:path";
import * as schema from "./schema";

/** The database or a transaction on it. */
export type Db = BaseSQLiteDatabase<"async", ResultSet, typeof schema>;

export function dataDir(): string {
  return path.resolve(/* turbopackIgnore: true */ process.env.POTATOVERSE_DATA_DIR ?? "data");
}

export function createDb(url: string, authToken?: string): LibSQLDatabase<typeof schema> {
  return drizzle(createClient({ url, authToken }), { schema });
}

// Workers have no disk and do not let one request use another's connections.
const onWorkers = () => globalThis.navigator?.userAgent === "Cloudflare-Workers";

function localFile() {
  mkdirSync(dataDir(), { recursive: true });
  return createDb(`file:${path.join(dataDir(), "potatoverse.db")}`);
}

// Cached on globalThis so dev-mode reloads do not open a new client each time.
const cache = globalThis as unknown as { potatoverseLibsql?: LibSQLDatabase<typeof schema> };

export function getDb(): LibSQLDatabase<typeof schema> {
  const url = process.env.TURSO_DATABASE_URL?.trim();
  if (url) {
    const connect = () => createDb(url, process.env.TURSO_AUTH_TOKEN?.trim());
    return onWorkers() ? connect() : (cache.potatoverseLibsql ??= connect());
  }
  if (onWorkers()) throw new Error("TURSO_DATABASE_URL is not set");
  return (cache.potatoverseLibsql ??= localFile());
}
