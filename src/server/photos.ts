import { and, asc, eq } from "drizzle-orm";
import type { Photo } from "../lib/types";
import type { Db } from "./db";
import { notFound } from "./errors";
import { findItem, toPhoto, touchItem } from "./items";
import { items, photos } from "./schema";
import { removeUpload, saveUpload } from "./uploads";

interface NewPhoto {
  caption?: string | null;
  isCover?: boolean;
}

async function insertPhoto(db: Db, itemId: number, source: "upload" | "url", location: string, extra: NewPhoto): Promise<Photo> {
  const [hasCover] = await db.select().from(photos).where(and(eq(photos.itemId, itemId), eq(photos.isCover, true)));
  // The first photo becomes the cover automatically.
  const isCover = extra.isCover === true || !hasCover;
  if (isCover) await db.update(photos).set({ isCover: false }).where(eq(photos.itemId, itemId));
  const [row] = await db
    .insert(photos)
    .values({ itemId, source, location, caption: extra.caption ?? null, isCover })
    .returning();
  await touchItem(db, itemId);
  return toPhoto(row!);
}

/** Photos can be added to a wish as well as to an owned game. */
async function findAny(db: Db, id: number): Promise<void> {
  const [row] = await db.select({ id: items.id }).from(items).where(eq(items.id, id));
  if (!row) throw notFound("Item");
}

export async function addUrlPhoto(db: Db, itemId: number, input: NewPhoto & { url: string }): Promise<Photo> {
  await findAny(db, itemId);
  return db.transaction((tx) => insertPhoto(tx, itemId, "url", input.url, input));
}

export async function addUploadPhoto(db: Db, itemId: number, bytes: Uint8Array, extra: NewPhoto): Promise<Photo> {
  await findAny(db, itemId);
  return db.transaction(async (tx) => insertPhoto(tx, itemId, "upload", await saveUpload(tx, bytes), extra));
}

async function findPhoto(db: Db, itemId: number, photoId: number) {
  await findItem(db, itemId);
  const [row] = await db.select().from(photos).where(and(eq(photos.id, photoId), eq(photos.itemId, itemId)));
  if (!row) throw notFound("Photo");
  return row;
}

export async function updatePhoto(db: Db, itemId: number, photoId: number, input: NewPhoto): Promise<Photo> {
  return db.transaction(async (tx) => {
    const current = await findPhoto(tx, itemId, photoId);
    if (input.isCover) await tx.update(photos).set({ isCover: false }).where(eq(photos.itemId, itemId));
    const [row] = await tx
      .update(photos)
      .set({
        caption: input.caption === undefined ? current.caption : input.caption,
        isCover: input.isCover ?? current.isCover,
      })
      .where(eq(photos.id, photoId))
      .returning();
    await touchItem(tx, itemId);
    return toPhoto(row!);
  });
}

export async function deletePhoto(db: Db, itemId: number, photoId: number): Promise<void> {
  await db.transaction(async (tx) => {
    const row = await findPhoto(tx, itemId, photoId);
    await tx.delete(photos).where(eq(photos.id, photoId));
    if (row.isCover) {
      const [next] = await tx.select().from(photos).where(eq(photos.itemId, itemId)).orderBy(asc(photos.id)).limit(1);
      if (next) await tx.update(photos).set({ isCover: true }).where(eq(photos.id, next.id));
    }
    await touchItem(tx, itemId);
    if (row.source === "upload") await removeUpload(tx, row.location);
  });
}
