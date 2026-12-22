// The wish list: items not owned yet, each with links to shops.
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { PRIORITIES, type ItemDetail, type ItemKind, type Wish } from "../lib/types";
import type { Db } from "./db";
import { invalid, notFound } from "./errors";
import { getItem } from "./items";
import { items, shopLinks } from "./schema";
import { parse, wishCreate, wishUpdate } from "./validation";

const wished = eq(items.status, "wishlist");

function toWishes(db: Db, rows: (typeof items.$inferSelect)[]): Wish[] {
  if (rows.length === 0) return [];
  const links = db
    .select()
    .from(shopLinks)
    .where(inArray(shopLinks.itemId, rows.map((r) => r.id)))
    .orderBy(asc(shopLinks.id))
    .all();
  const parentIds = rows.flatMap((r) => (r.parentId === null ? [] : [r.parentId]));
  const parents = parentIds.length
    ? db.select({ id: items.id, title: items.title }).from(items).where(inArray(items.id, parentIds)).all()
    : [];
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    kind: r.kind,
    parentId: r.parentId,
    parent: parents.find((p) => p.id === r.parentId) ?? null,
    description: r.description,
    priority: r.priority ?? "wanted",
    links: links.filter((l) => l.itemId === r.id).map(({ id, name, url }) => ({ id, name, url })),
  }));
}

function findWish(db: Db, id: number) {
  const row = db.select().from(items).where(and(eq(items.id, id), wished)).get();
  if (!row) throw notFound("Wish");
  return row;
}

/** Most wanted first, then by title. */
export function listWishes(db: Db): Wish[] {
  const rows = db.select().from(items).where(wished).orderBy(sql`${items.title} collate nocase`).all();
  const rank = (w: Wish) => PRIORITIES.indexOf(w.priority);
  return toWishes(db, rows).sort((a, b) => rank(a) - rank(b));
}

export function getWish(db: Db, id: number): Wish {
  return toWishes(db, [findWish(db, id)])[0]!;
}

/** A wish may belong to a game you already own, under the same rules as the collection. */
function checkParent(db: Db, kind: ItemKind, parentId: number | null): void {
  if (parentId === null) return;
  if (kind === "base") throw invalid("parentId", "A base game cannot have a parent");
  const parent = db.select({ id: items.id }).from(items).where(and(eq(items.id, parentId), eq(items.status, "owned"))).get();
  if (!parent) throw invalid("parentId", "Parent game is not in your collection");
}

function setLinks(db: Db, itemId: number, links: { name: string; url: string }[]): void {
  db.delete(shopLinks).where(eq(shopLinks.itemId, itemId)).run();
  if (links.length) db.insert(shopLinks).values(links.map((l) => ({ ...l, itemId }))).run();
}

export function createWish(db: Db, body: unknown): Wish {
  const { links = [], ...fields } = parse(wishCreate, body);
  const id = db.transaction((tx) => {
    checkParent(tx, fields.kind ?? "base", fields.parentId ?? null);
    const { id } = tx
      .insert(items)
      .values({ ...fields, priority: fields.priority ?? "wanted", status: "wishlist" })
      .returning({ id: items.id })
      .get();
    setLinks(tx, id, links);
    return id;
  });
  return getWish(db, id);
}

export function updateWish(db: Db, id: number, body: unknown): Wish {
  const { links, ...fields } = parse(wishUpdate, body);
  db.transaction((tx) => {
    const next = { ...findWish(tx, id), ...fields };
    checkParent(tx, next.kind, next.parentId);
    tx.update(items).set({ ...fields, updatedAt: new Date().toISOString() }).where(eq(items.id, id)).run();
    if (links) setLinks(tx, id, links);
  });
  return getWish(db, id);
}

export function deleteWish(db: Db, id: number): void {
  findWish(db, id);
  db.delete(items).where(eq(items.id, id)).run();
}

/** Moves a wish into the collection. Shop links stay in the database but are no longer shown. */
export function acquireWish(db: Db, id: number): ItemDetail {
  findWish(db, id);
  const now = new Date().toISOString();
  // "Date added" means added to the collection, so it starts now.
  db.update(items).set({ status: "owned", priority: null, createdAt: now, updatedAt: now }).where(eq(items.id, id)).run();
  return getItem(db, id);
}
