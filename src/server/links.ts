// Rulebooks, videos and notes: lists that belong to an item.
import { and, asc, eq } from "drizzle-orm";
import type { z } from "zod";
import type { Db } from "./db";
import { notFound } from "./errors";
import { findItem, touchItem } from "./items";
import { notes, rulebooks, videos } from "./schema";
import { parse, rulebookCreate, rulebookUpdate, videoCreate, videoUpdate, noteCreate, noteUpdate } from "./validation";

// All three tables share the columns used here (id, itemId), so one implementation serves both.
function linkStore<C extends z.ZodType, U extends z.ZodType>(
  table: typeof rulebooks | typeof videos | typeof notes,
  name: string,
  createSchema: C,
  updateSchema: U,
) {
  const t = table as typeof rulebooks;
  const match = (itemId: number, id: number) => and(eq(t.id, id), eq(t.itemId, itemId));
  const find = (db: Db, itemId: number, id: number) => {
    findItem(db, itemId);
    const row = db.select().from(t).where(match(itemId, id)).get();
    if (!row) throw notFound(name);
    return row;
  };
  const strip = ({ itemId: _itemId, ...row }: Record<string, unknown>) => row;

  return {
    list(db: Db, itemId: number) {
      findItem(db, itemId);
      return db.select().from(t).where(eq(t.itemId, itemId)).orderBy(asc(t.id)).all().map(strip);
    },
    create(db: Db, itemId: number, body: unknown) {
      findItem(db, itemId);
      const values = parse(createSchema, body) as typeof rulebooks.$inferInsert;
      const row = db.insert(t).values({ ...values, itemId }).returning().get();
      touchItem(db, itemId);
      return strip(row);
    },
    update(db: Db, itemId: number, id: number, body: unknown) {
      const current = find(db, itemId, id);
      const values = parse(updateSchema, body) as Partial<typeof rulebooks.$inferInsert>;
      if (Object.values(values).every((v) => v === undefined)) return strip(current);
      const row = db.update(t).set(values).where(match(itemId, id)).returning().get();
      touchItem(db, itemId);
      return strip(row);
    },
    remove(db: Db, itemId: number, id: number) {
      find(db, itemId, id);
      db.delete(t).where(match(itemId, id)).run();
      touchItem(db, itemId);
    },
  };
}

export const linkStores = {
  rulebooks: linkStore(rulebooks, "Rulebook", rulebookCreate, rulebookUpdate),
  videos: linkStore(videos, "Video", videoCreate, videoUpdate),
  notes: linkStore(notes, "Note", noteCreate, noteUpdate),
};
