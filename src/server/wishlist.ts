// The wish list: items not owned yet, each with links to shops.
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { PRIORITIES, type ItemDetail, type ItemKind, type Wish } from "../lib/types";
import type { Db } from "./db";
import { invalid, notFound } from "./errors";
import { deleteRecords, getItem } from "./items";
import { items, shopLinks } from "./schema";
import { parse, wishCreate, wishUpdate } from "./validation";

const wished = eq(items.status, "wishlist");

async function toWishes(db: Db, rows: (typeof items.$inferSelect)[]): Promise<Wish[]> {
  if (rows.length === 0) return [];
  const links = await db
    .select()
    .from(shopLinks)
    .where(inArray(shopLinks.itemId, rows.map((r) => r.id)))
    .orderBy(asc(shopLinks.id));
  const parentIds = rows.flatMap((r) => (r.parentId === null ? [] : [r.parentId]));
  const parents = parentIds.length
    ? await db.select({ id: items.id, title: items.title }).from(items).where(inArray(items.id, parentIds))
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

async function findWish(db: Db, id: number) {
  const [row] = await db.select().from(items).where(and(eq(items.id, id), wished));
  if (!row) throw notFound("Wish");
  return row;
}

/** Most wanted first, then by title. */
export async function listWishes(db: Db): Promise<Wish[]> {
  const rows = await db.select().from(items).where(wished).orderBy(sql`${items.title} collate nocase`);
  const rank = (w: Wish) => PRIORITIES.indexOf(w.priority);
  return (await toWishes(db, rows)).sort((a, b) => rank(a) - rank(b));
}

export async function getWish(db: Db, id: number): Promise<Wish> {
  return (await toWishes(db, [await findWish(db, id)]))[0]!;
}

/** A wish may belong to a game you already own, under the same rules as the collection. */
async function checkParent(db: Db, kind: ItemKind, parentId: number | null): Promise<void> {
  if (parentId === null) return;
  if (kind === "base") throw invalid("parentId", "A base game cannot have a parent");
  const [parent] = await db.select({ id: items.id }).from(items).where(and(eq(items.id, parentId), eq(items.status, "owned")));
  if (!parent) throw invalid("parentId", "Parent game is not in your collection");
}

async function setLinks(db: Db, itemId: number, links: { name: string; url: string }[]): Promise<void> {
  await db.delete(shopLinks).where(eq(shopLinks.itemId, itemId));
  if (links.length) await db.insert(shopLinks).values(links.map((l) => ({ ...l, itemId })));
}

export async function createWish(db: Db, body: unknown): Promise<Wish> {
  const { links = [], ...fields } = parse(wishCreate, body);
  const id = await db.transaction(async (tx) => {
    await checkParent(tx, fields.kind ?? "base", fields.parentId ?? null);
    const [created] = await tx
      .insert(items)
      .values({ ...fields, priority: fields.priority ?? "wanted", status: "wishlist" })
      .returning({ id: items.id });
    await setLinks(tx, created!.id, links);
    return created!.id;
  });
  return getWish(db, id);
}

export async function updateWish(db: Db, id: number, body: unknown): Promise<Wish> {
  const { links, ...fields } = parse(wishUpdate, body);
  await db.transaction(async (tx) => {
    const next = { ...(await findWish(tx, id)), ...fields };
    await checkParent(tx, next.kind, next.parentId);
    await tx.update(items).set({ ...fields, updatedAt: new Date().toISOString() }).where(eq(items.id, id));
    if (links) await setLinks(tx, id, links);
  });
  return getWish(db, id);
}

export async function deleteWish(db: Db, id: number): Promise<void> {
  await db.transaction(async (tx) => {
    await findWish(tx, id);
    await deleteRecords(tx, id);
  });
}

/** Moves a wish into the collection. Shop links stay in the database but are no longer shown. */
export async function acquireWish(db: Db, id: number): Promise<ItemDetail> {
  await findWish(db, id);
  const now = new Date().toISOString();
  // "Date added" means added to the collection, so it starts now.
  await db.update(items).set({ status: "owned", priority: null, createdAt: now, updatedAt: now }).where(eq(items.id, id));
  return getItem(db, id);
}
