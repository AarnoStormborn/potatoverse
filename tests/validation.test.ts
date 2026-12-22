import { beforeAll, describe, expect, it } from "vitest";
import { assertSameOrigin, readBody } from "@/server/http";
import { deleteItem, filterOptions, getItem, updateItem } from "@/server/items";
import { linkStores } from "@/server/links";
import { addUploadPhoto, deletePhoto, updatePhoto } from "@/server/photos";
import { MAX_UPLOAD_BYTES, readUpload, sniffImage } from "@/server/uploads";
import { httpUrl, itemCreate, itemUpdate, parseListQuery } from "@/server/validation";
import { photoFiles, photos, rulebooks, videos } from "@/server/schema";
import { add, testDb, type TestDb } from "./helpers";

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
  let db: TestDb, base: number, exp: number, promo: number;
  beforeAll(async () => {
    db = await testDb();
    base = (await add(db, { title: "Base", minPlayers: 2, maxPlayers: 4 })).id;
    exp = (await add(db, { title: "Exp", kind: "expansion", parentId: base })).id;
    promo = (await add(db, { title: "Promo", kind: "other", parentId: exp })).id;
  });

  it("checks ranges against the merged item", async () => {
    await expect(updateItem(db, base, { minPlayers: 5 })).rejects.toThrow("Validation failed");
    await expect(add(db, { title: "x", minPlayTime: 60, maxPlayTime: 30 })).rejects.toThrow("Validation failed");
  });
  it("rejects invalid parents", async () => {
    await expect(add(db, { title: "x", parentId: base })).rejects.toThrow(); // base with parent
    await expect(add(db, { title: "x", kind: "variant", parentId: 999 })).rejects.toThrow();
    await expect(updateItem(db, exp, { parentId: exp })).rejects.toThrow();
    await expect(updateItem(db, exp, { parentId: promo })).rejects.toThrow(); // cycle
  });
  it("keeps children and leaves nothing else behind on delete", async () => {
    await updateItem(db, base, { publishers: ["Solo Press"] });
    await linkStores.videos.create(db, base, { title: "t", url: "https://example.com/v" });
    await linkStores.rulebooks.create(db, base, { label: "r", url: "https://example.com/r" });
    await addUploadPhoto(db, base, PNG, {});
    await deleteItem(db, base);
    expect((await getItem(db, exp)).parentId).toBeNull();
    expect((await filterOptions(db)).publishers).toEqual([]);
    for (const table of [videos, rulebooks, photos, photoFiles]) expect(await db.select().from(table)).toEqual([]);
  });
});

describe("links and uploads", () => {
  let db: TestDb, item: number;
  beforeAll(async () => {
    db = await testDb();
    item = (await add(db, { title: "Item" })).id;
  });

  it("validates link URLs on create and update, scoped to the item", async () => {
    const { videos, rulebooks } = linkStores;
    await expect(videos.create(db, item, { title: "t", url: "javascript:1" })).rejects.toThrow("Validation failed");
    const book = await rulebooks.create(db, item, { label: "Rules", url: "https://example.com/r.pdf" });
    await expect(rulebooks.update(db, item, book.id as number, { url: "file:///x" })).rejects.toThrow("Validation failed");
    const other = await add(db, { title: "Other" });
    await expect(rulebooks.remove(db, other.id, book.id as number)).rejects.toThrow("not found");
  });
  it("identifies images by content", () => {
    expect(sniffImage(PNG)).toBe("png");
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
  it("rejects wrong type and oversized files", async () => {
    await expect(addUploadPhoto(db, item, new TextEncoder().encode("hello"), {})).rejects.toThrow("Only JPEG");
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    big.set(PNG);
    await expect(addUploadPhoto(db, item, big, {})).rejects.toThrow("larger than");
  });
  it("manages the cover and removes files", async () => {
    const first = await addUploadPhoto(db, item, PNG, {});
    const second = await addUploadPhoto(db, item, PNG, {});
    expect([first.isCover, second.isCover]).toEqual([true, false]);
    await updatePhoto(db, item, second.id, { isCover: true });
    expect((await getItem(db, item)).coverUrl).toBe(second.url);
    expect(new Uint8Array((await readUpload(db, second.url.split("/").pop()!))!.bytes)).toEqual(PNG);
    await deletePhoto(db, item, second.id);
    expect((await getItem(db, item)).coverUrl).toBe(first.url);
    expect(await db.select().from(photoFiles)).toHaveLength(1);
    await deleteItem(db, item);
    expect(await db.select().from(photoFiles)).toHaveLength(0);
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
