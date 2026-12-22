import { beforeAll, describe, expect, it } from "vitest";
import { getItem, listItems } from "@/server/items";
import { linkStores } from "@/server/links";
import { parseListQuery } from "@/server/validation";
import { add, testDb, type TestDb } from "./helpers";

describe("notes", () => {
  let db: TestDb, id: number, other: number;
  beforeAll(async () => {
    db = await testDb();
    id = (await add(db, { title: "Alpha" })).id;
    other = (await add(db, { title: "Beta", kind: "expansion", parentId: id })).id;
  });
  const search = async (q: string) => (await listItems(db, parseListQuery(new URLSearchParams({ q })))).items.map((i) => i.title);

  it("can be added, edited, searched and deleted per item", async () => {
    const note = (await linkStores.notes.create(db, other, { body: "missing a meeple" })) as { id: number };
    expect((await getItem(db, id)).notes).toEqual([]);
    expect(await search("meeple")).toEqual(["Beta"]);
    await linkStores.notes.update(db, other, note.id, { body: "all pieces found" });
    expect((await getItem(db, other)).notes.map((n) => n.body)).toEqual(["all pieces found"]);
    await expect(linkStores.notes.update(db, id, note.id, { body: "x" })).rejects.toThrow("not found");
    await linkStores.notes.remove(db, other, note.id);
    expect((await getItem(db, other)).notes).toEqual([]);
  });
  it("rejects blank notes", async () => {
    await expect(linkStores.notes.create(db, id, { body: "  " })).rejects.toThrow();
  });
});
