import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { createDb } from "@/server/db";
import { createItem } from "@/server/items";
import { itemCreate } from "@/server/validation";

/** A throwaway file database: libSQL's ":memory:" does not survive a transaction. */
export async function testDb() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "potatoverse-db-"));
  const db = createDb(`file:${path.join(dir, "test.db")}`);
  await migrate(db, { migrationsFolder: "drizzle" });
  return db;
}
export function add(db: Awaited<ReturnType<typeof testDb>>, input: Record<string, unknown>) {
  return createItem(db, itemCreate.parse(input));
}
export type TestDb = Awaited<ReturnType<typeof testDb>>;
