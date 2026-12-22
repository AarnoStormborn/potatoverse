import { describe, expect, it } from "vitest";
import { getItem, listItems } from "@/server/items";
import { linkStores } from "@/server/links";
import { parseListQuery } from "@/server/validation";
import { add, memoryDb } from "./helpers";

describe("notes", () => {
  const db = memoryDb();
  const id = add(db, { title: "Alpha" }).id;
  const other = add(db, { title: "Beta", kind: "expansion", parentId: id }).id;
  const search = (q: string) => listItems(db, parseListQuery(new URLSearchParams({ q }))).items.map((i) => i.title);

  it("can be added, edited, searched and deleted per item", () => {
    const note = linkStores.notes.create(db, other, { body: "missing a meeple" }) as { id: number };
    expect(getItem(db, id).notes).toEqual([]);
    expect(search("meeple")).toEqual(["Beta"]);
    linkStores.notes.update(db, other, note.id, { body: "all pieces found" });
    expect(getItem(db, other).notes.map((n) => n.body)).toEqual(["all pieces found"]);
    expect(() => linkStores.notes.update(db, id, note.id, { body: "x" })).toThrow("not found");
    linkStores.notes.remove(db, other, note.id);
    expect(getItem(db, other).notes).toEqual([]);
  });
  it("rejects blank notes", () => {
    expect(() => linkStores.notes.create(db, id, { body: "  " })).toThrow();
  });
});
