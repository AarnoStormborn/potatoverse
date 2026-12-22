import { describe, expect, it } from "vitest";
import { getItem, listItems } from "@/server/items";
import { parseListQuery } from "@/server/validation";
import { acquireWish, createWish, deleteWish, listWishes, updateWish } from "@/server/wishlist";
import { add, memoryDb } from "./helpers";

describe("wish list", () => {
  const db = memoryDb();
  const owned = add(db, { title: "Alpha" }).id;
  const titles = () => listItems(db, parseListQuery(new URLSearchParams())).items.map((i) => i.title);
  const link = { name: "Shop", url: "https://example.com/a" };

  it("is kept apart from the collection until acquired", () => {
    const wish = createWish(db, { title: "Beta", kind: "expansion", parentId: owned, links: [link] });
    createWish(db, { title: "Zeta", priority: "most_wanted" });
    expect(listWishes(db).map((w) => w.title)).toEqual(["Zeta", "Beta"]);
    expect(titles()).toEqual(["Alpha"]);
    expect(() => getItem(db, wish.id)).toThrow("not found");

    expect(updateWish(db, wish.id, { description: "Soon" }).links).toHaveLength(1);
    expect(updateWish(db, wish.id, { links: [] }).links).toEqual([]);

    expect(acquireWish(db, wish.id).parent?.title).toBe("Alpha");
    expect(titles()).toEqual(["Alpha", "Beta"]);
    expect(() => deleteWish(db, wish.id)).toThrow("not found");
    expect(() => deleteWish(db, owned)).toThrow("not found");
  });
  it("validates links and parents", () => {
    expect(() => createWish(db, { title: "X", links: [{ name: "Bad", url: "javascript:alert(1)" }] })).toThrow();
    expect(() => createWish(db, { title: "X", parentId: owned })).toThrow();
    expect(() => createWish(db, { title: "X", kind: "expansion", parentId: 9999 })).toThrow();
  });
});
