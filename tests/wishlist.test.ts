import { beforeAll, describe, expect, it } from "vitest";
import { getItem, listItems, sendToWishlist } from "@/server/items";
import { parseListQuery } from "@/server/validation";
import { acquireWish, createWish, deleteWish, getWish, listWishes, searchWishes, updateWish } from "@/server/wishlist";
import { add, testDb, type TestDb } from "./helpers";

describe("wish list", () => {
  let db: TestDb, owned: number;
  beforeAll(async () => {
    db = await testDb();
    owned = (await add(db, { title: "Alpha" })).id;
  });
  const titles = async () => (await listItems(db, parseListQuery(new URLSearchParams()))).items.map((i) => i.title);
  const link = { name: "Shop", url: "https://example.com/a" };

  it("is kept apart from the collection until acquired", async () => {
    const wish = await createWish(db, { title: "Beta", kind: "expansion", parentId: owned, links: [link] });
    await createWish(db, { title: "Zeta" });
    expect((await listWishes(db)).map((w) => w.title)).toEqual(["Beta", "Zeta"]);
    expect(await titles()).toEqual(["Alpha"]);
    await expect(getItem(db, wish.id)).rejects.toThrow("not found");

    expect((await updateWish(db, wish.id, { description: "Soon" })).links).toHaveLength(1);
    expect((await updateWish(db, wish.id, { links: [] })).links).toEqual([]);

    expect((await acquireWish(db, wish.id)).parent?.title).toBe("Alpha");
    expect(await titles()).toEqual(["Alpha", "Beta"]);
    await expect(deleteWish(db, wish.id)).rejects.toThrow("not found");
    await expect(deleteWish(db, owned)).rejects.toThrow("not found");
  });
  it("validates links and parents", async () => {
    await expect(createWish(db, { title: "X", links: [{ name: "Bad", url: "javascript:alert(1)" }] })).rejects.toThrow();
    await expect(createWish(db, { title: "X", parentId: owned })).rejects.toThrow();
    await expect(createWish(db, { title: "X", kind: "expansion", parentId: 9999 })).rejects.toThrow();
  });
  it("keeps every detail through buying and sending back", async () => {
    const wish = await createWish(db, { title: "Gamma", minPlayers: 2, maxPlayers: 4, designers: ["Ana"], links: [link] });
    const bought = await acquireWish(db, wish.id);
    expect(bought).toMatchObject({ minPlayers: 2, maxPlayers: 4, designers: ["Ana"] });

    await sendToWishlist(db, wish.id);
    await expect(getItem(db, wish.id)).rejects.toThrow("not found");
    const back = (await listWishes(db)).find((w) => w.id === wish.id)!;
    expect(back).toMatchObject({ designers: ["Ana"], links: [link] });
  });
  it("moves a game's expansions with it, and lets a wish belong to another wish", async () => {
    const base = await add(db, { title: "Base" });
    const extra = await add(db, { title: "Extra", kind: "expansion", parentId: base.id });
    await sendToWishlist(db, base.id);
    expect((await listWishes(db)).map((w) => w.title)).toEqual(expect.arrayContaining(["Base", "Extra"]));
    expect((await getWish(db, base.id)).children).toMatchObject([{ id: extra.id, wished: true }]);

    const variant = await createWish(db, { title: "Variant", kind: "variant", parentId: base.id });
    expect(variant.parent).toMatchObject({ id: base.id, wished: true });
    // Bought on its own, it must not reveal the private wish it belongs to.
    expect((await acquireWish(db, extra.id)).parent).toBeNull();
    await expect(add(db, { title: "Y", kind: "expansion", parentId: base.id })).rejects.toThrow("Validation failed");
  });
  it("is searched and sorted apart from the collection", async () => {
    await createWish(db, { title: "Omega" });
    await createWish(db, { title: "Kappa", links: [link] });
    const find = async (query: string) => (await searchWishes(db, parseListQuery(new URLSearchParams(query)))).items;
    expect((await find("")).find((w) => w.title === "Kappa")).toMatchObject({ links: [link] });
    expect((await find("q=omeg")).map((w) => w.title)).toEqual(["Omega"]);
    expect(await titles()).not.toContain("Omega");
  });
});
