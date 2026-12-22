import { existsSync, readdirSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { uploadsDir } from "@/server/db";
import { assertSameOrigin, readBody } from "@/server/http";
import { deleteItem, filterOptions, getItem, updateItem } from "@/server/items";
import { linkStores } from "@/server/links";
import { addUploadPhoto, deletePhoto, updatePhoto } from "@/server/photos";
import { MAX_UPLOAD_BYTES, sniffImage, uploadPath } from "@/server/uploads";
import { httpUrl, itemCreate, itemUpdate, parseListQuery } from "@/server/validation";
import { add, memoryDb, tempDataDir } from "./helpers";

const cleanup = tempDataDir();
afterAll(cleanup);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);

describe("input validation", () => {
  it("accepts only http and https URLs", () => {
    for (const url of ["http://example.com", "https://youtu.be/abc?t=1"]) expect(httpUrl.safeParse(url).success).toBe(true);
    for (const url of ["javascript:alert(1)", "data:text/html,x", "file:///etc/passwd", "ftp://x.com", "http:foo", "//x.com", "x.com", ""]) {
      expect(httpUrl.safeParse(url).success, url).toBe(false);
    }
  });
  it("rejects bad item fields", () => {
    for (const bad of [{}, { title: "  " }, { title: "x", kind: "boardgame" }, { title: "x", complexity: 6 },
      { title: "x", minPlayers: 0 }, { title: "x", year: 1.5 }, { title: "x", status: "wishlist" }]) {
      expect(itemCreate.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });
  it("does not default omitted fields on update, and de-duplicates names", () => {
    expect(itemUpdate.parse({})).toEqual({});
    expect(itemCreate.parse({ title: "x", publishers: ["Acme", "acme "] }).publishers).toEqual(["acme"]);
  });
  it("rejects bad list queries", () => {
    for (const q of ["players=abc", "pageSize=101", "sort=id", "kind=nope", "parent=abc", "bogus=1"]) {
      expect(() => parseListQuery(new URLSearchParams(q)), q).toThrow("Validation failed");
    }
  });
});

describe("cross-field and parent rules", () => {
  const db = memoryDb();
  const base = add(db, { title: "Base", minPlayers: 2, maxPlayers: 4 });
  const exp = add(db, { title: "Exp", kind: "expansion", parentId: base.id });
  const promo = add(db, { title: "Promo", kind: "other", parentId: exp.id });

  it("checks ranges against the merged item", () => {
    expect(() => updateItem(db, base.id, { minPlayers: 5 })).toThrow("Validation failed");
    expect(() => add(db, { title: "x", minPlayTime: 60, maxPlayTime: 30 })).toThrow("Validation failed");
  });
  it("rejects invalid parents", () => {
    expect(() => add(db, { title: "x", parentId: base.id })).toThrow(); // base with parent
    expect(() => add(db, { title: "x", kind: "variant", parentId: 999 })).toThrow();
    expect(() => updateItem(db, exp.id, { parentId: exp.id })).toThrow();
    expect(() => updateItem(db, exp.id, { parentId: promo.id })).toThrow(); // cycle
  });
  it("keeps children and prunes unused terms on delete", () => {
    updateItem(db, base.id, { publishers: ["Solo Press"] });
    deleteItem(db, base.id);
    expect(getItem(db, exp.id).parentId).toBeNull();
    expect(filterOptions(db).publishers).toEqual([]);
  });
});

describe("links and uploads", () => {
  const db = memoryDb();
  const item = add(db, { title: "Item" });

  it("validates link URLs on create and update, scoped to the item", () => {
    const { videos, rulebooks } = linkStores;
    expect(() => videos.create(db, item.id, { title: "t", url: "javascript:1" })).toThrow("Validation failed");
    const book = rulebooks.create(db, item.id, { label: "Rules", url: "https://example.com/r.pdf" });
    expect(() => rulebooks.update(db, item.id, book.id as number, { url: "file:///x" })).toThrow("Validation failed");
    const other = add(db, { title: "Other" });
    expect(() => rulebooks.remove(db, other.id, book.id as number)).toThrow("not found");
  });
  it("identifies images by content", () => {
    expect(sniffImage(PNG)).toBe("png");
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
  it("refuses path traversal", () => {
    for (const name of ["../potatoverse.db", "..%2Fx.png", "a.png", "/etc/passwd", "00000000-0000-0000-0000-000000000000.svg"]) {
      expect(uploadPath(name), name).toBeNull();
    }
  });
  it("rejects wrong type and oversized files", () => {
    expect(() => addUploadPhoto(db, item.id, new TextEncoder().encode("hello"), {})).toThrow("Only JPEG");
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    big.set(PNG);
    expect(() => addUploadPhoto(db, item.id, big, {})).toThrow("larger than");
  });
  it("manages the cover and removes files", () => {
    const first = addUploadPhoto(db, item.id, PNG, {});
    const second = addUploadPhoto(db, item.id, PNG, {});
    expect([first.isCover, second.isCover]).toEqual([true, false]);
    updatePhoto(db, item.id, second.id, { isCover: true });
    expect(getItem(db, item.id).coverUrl).toBe(second.url);
    deletePhoto(db, item.id, second.id);
    expect(getItem(db, item.id).coverUrl).toBe(first.url);
    expect(readdirSync(uploadsDir())).toHaveLength(1);
    deleteItem(db, item.id);
    expect(readdirSync(uploadsDir())).toHaveLength(0);
    expect(existsSync(uploadsDir())).toBe(true);
  });
});

describe("request guards", () => {
  const post = (headers: Record<string, string>) =>
    new Request("http://localhost:3000/api/items", { method: "POST", headers: { host: "localhost:3000", ...headers } });

  it("blocks cross-site writes only", () => {
    expect(() => assertSameOrigin(post({ "sec-fetch-site": "cross-site" }))).toThrow();
    expect(() => assertSameOrigin(post({ origin: "https://evil.example" }))).toThrow();
    expect(() => assertSameOrigin(post({ origin: "null" }))).toThrow();
    expect(() => assertSameOrigin(post({ origin: "http://localhost:3000" }))).not.toThrow();
    expect(() => assertSameOrigin(post({}))).not.toThrow();
  });
  it("limits body size without trusting content-length", async () => {
    const request = new Request("http://localhost/x", { method: "POST", body: "x".repeat(20) });
    await expect(readBody(request, 10)).rejects.toThrow("too large");
  });
});
