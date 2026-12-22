import { and, asc, eq } from "drizzle-orm";
import type { Photo } from "../lib/types";
import type { Db } from "./db";
import { notFound } from "./errors";
import { findItem, toPhoto, touchItem } from "./items";
import { photos } from "./schema";
import { removeUpload, saveUpload } from "./uploads";

interface NewPhoto {
  caption?: string | null;
  isCover?: boolean;
}

function insertPhoto(db: Db, itemId: number, source: "upload" | "url", location: string, extra: NewPhoto): Photo {
  return db.transaction((tx) => {
    const hasCover = tx.select().from(photos).where(and(eq(photos.itemId, itemId), eq(photos.isCover, true))).get();
    // The first photo becomes the cover automatically.
    const isCover = extra.isCover === true || !hasCover;
    if (isCover) tx.update(photos).set({ isCover: false }).where(eq(photos.itemId, itemId)).run();
    const row = tx
      .insert(photos)
      .values({ itemId, source, location, caption: extra.caption ?? null, isCover })
      .returning()
      .get();
    touchItem(tx, itemId);
    return toPhoto(row);
  });
}

export function addUrlPhoto(db: Db, itemId: number, input: NewPhoto & { url: string }): Photo {
  findItem(db, itemId);
  return insertPhoto(db, itemId, "url", input.url, input);
}

export function addUploadPhoto(db: Db, itemId: number, bytes: Uint8Array, extra: NewPhoto): Photo {
  findItem(db, itemId);
  const name = saveUpload(bytes);
  try {
    return insertPhoto(db, itemId, "upload", name, extra);
  } catch (error) {
    removeUpload(name);
    throw error;
  }
}

function findPhoto(db: Db, itemId: number, photoId: number) {
  findItem(db, itemId);
  const row = db.select().from(photos).where(and(eq(photos.id, photoId), eq(photos.itemId, itemId))).get();
  if (!row) throw notFound("Photo");
  return row;
}

export function updatePhoto(db: Db, itemId: number, photoId: number, input: NewPhoto): Photo {
  return db.transaction((tx) => {
    const current = findPhoto(tx, itemId, photoId);
    if (input.isCover) tx.update(photos).set({ isCover: false }).where(eq(photos.itemId, itemId)).run();
    const row = tx
      .update(photos)
      .set({
        caption: input.caption === undefined ? current.caption : input.caption,
        isCover: input.isCover ?? current.isCover,
      })
      .where(eq(photos.id, photoId))
      .returning()
      .get();
    touchItem(tx, itemId);
    return toPhoto(row);
  });
}

export function deletePhoto(db: Db, itemId: number, photoId: number): void {
  const removed = db.transaction((tx) => {
    const row = findPhoto(tx, itemId, photoId);
    tx.delete(photos).where(eq(photos.id, photoId)).run();
    if (row.isCover) {
      const next = tx.select().from(photos).where(eq(photos.itemId, itemId)).orderBy(asc(photos.id)).get();
      if (next) tx.update(photos).set({ isCover: true }).where(eq(photos.id, next.id)).run();
    }
    touchItem(tx, itemId);
    return row;
  });
  if (removed.source === "upload") removeUpload(removed.location);
}
