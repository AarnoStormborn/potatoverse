import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createDb } from "@/server/db";
import { createItem } from "@/server/items";
import { itemCreate } from "@/server/validation";

export function memoryDb() {
  return createDb(":memory:");
}
export function add(db: ReturnType<typeof memoryDb>, input: Record<string, unknown>) {
  return createItem(db, itemCreate.parse(input));
}
export function tempDataDir(): () => void {
  const dir = mkdtempSync(path.join(os.tmpdir(), "potatoverse-test-"));
  process.env.POTATOVERSE_DATA_DIR = dir;
  return () => rmSync(dir, { recursive: true, force: true });
}
