import { randomUUID } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { uploadsDir } from "./db";
import { ApiError } from "./errors";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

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

const UPLOAD_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|gif)$/;

/** Only names we generated ourselves resolve to a path, which rules out traversal. */
export function uploadPath(name: string): { path: string; contentType: string } | null {
  const match = UPLOAD_NAME.exec(name);
  if (!match) return null;
  return {
    path: path.join(/* turbopackIgnore: true */ uploadsDir(), name),
    contentType: IMAGE_TYPES[match[1] as ImageExt],
  };
}

export function saveUpload(bytes: Uint8Array): string {
  if (bytes.length === 0) throw new ApiError(400, "File is empty");
  if (bytes.length > MAX_UPLOAD_BYTES) throw new ApiError(413, "File is larger than 5 MB");
  const ext = sniffImage(bytes);
  if (!ext) throw new ApiError(415, "Only JPEG, PNG, WebP and GIF images are accepted");
  const name = `${randomUUID()}.${ext}`;
  mkdirSync(uploadsDir(), { recursive: true });
  writeFileSync(uploadPath(name)!.path, bytes, { flag: "wx" });
  return name;
}

export function removeUpload(name: string): void {
  const target = uploadPath(name);
  if (target) rmSync(target.path, { force: true });
}
