// Uploaded images are kept in the database, so there is one thing to host and back up.
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { Db } from "./db";
import { ApiError } from "./errors";
import { photoFiles } from "./schema";

// Keeps each photo small: they are stored in the database and pass through the Worker's memory.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export const IMAGE_TYPES = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
} as const;
export type ImageExt = keyof typeof IMAGE_TYPES;

/** Identify the image from its bytes; the client's file name and MIME type are not trusted. */
export function sniffImage(bytes: Uint8Array): ImageExt | null {
  const at = (offset: number, sig: number[]) => sig.every((b, i) => bytes[offset + i] === b);
  const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
  if (at(0, [0xff, 0xd8, 0xff])) return "jpg";
  if (at(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (at(0, ascii("RIFF")) && at(8, ascii("WEBP"))) return "webp";
  if (at(0, ascii("GIF87a")) || at(0, ascii("GIF89a"))) return "gif";
  return null;
}

/** Returns the generated name the image is stored under. */
export async function saveUpload(db: Db, bytes: Uint8Array): Promise<string> {
  if (bytes.length === 0) throw new ApiError(400, "File is empty");
  if (bytes.length > MAX_UPLOAD_BYTES) throw new ApiError(413, "File is larger than 4 MB");
  const ext = sniffImage(bytes);
  if (!ext) throw new ApiError(415, "Only JPEG, PNG, WebP and GIF images are accepted");
  const name = `${randomUUID()}.${ext}`;
  await db.insert(photoFiles).values({ name, contentType: IMAGE_TYPES[ext], bytes: Buffer.from(bytes) });
  return name;
}

export async function readUpload(db: Db, name: string) {
  const [file] = await db.select().from(photoFiles).where(eq(photoFiles.name, name));
  return file ?? null;
}

export async function removeUpload(db: Db, name: string): Promise<void> {
  await db.delete(photoFiles).where(eq(photoFiles.name, name));
}
