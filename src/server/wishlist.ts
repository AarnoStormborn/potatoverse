// The wish list: items not owned yet, each with links to shops.
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { type ItemDetail, type ItemKind, type Wish, type WishDetail, type WishPage } from "../lib/types";
import type { Db } from "./db";
import { invalid, notFound } from "./errors";
import { checkItem, columns, deleteRecords, getItem, listItems, pruneTerms, setTerms, summarize } from "./items";
import { items, shopLinks } from "./schema";
import { parse, wishCreate, wishUpdate, type ListQuery } from "./validation";

const wished = eq(items.status, "wishlist");

async function toWishes(db: Db, rows: (typeof items.$inferSelect)[]): Promise<Wish[]> {
  if (rows.length === 0) return [];
  const links = await db
    .select()
    .from(shopLinks)
    .where(inArray(shopLinks.itemId, rows.map((r) => r.id)))
    .orderBy(asc(shopLinks.id));
  return (await summarize(db, rows)).map((summary) => ({
    ...summary,
    links: links.filter((l) => l.itemId === summary.id).map(({ id, name, url }) => ({ id, name, url })),
  }));
}

async function findWish(db: Db, id: number) {
  const [row] = await db.select().from(items).where(and(eq(items.id, id), wished));
  if (!row) throw notFound("Wish");
  return row;
}

export async function listWishes(db: Db): Promise<Wish[]> {
  const rows = await db.select().from(items).where(wished).orderBy(sql`${items.title} collate nocase`);
  return toWishes(db, rows);
}

/** The wish list searched, filtered and sorted the way the collection is. */
export async function searchWishes(db: Db, query: ListQuery): Promise<WishPage> {
  const page = await listItems(db, query, "wishlist");
  const ids = page.items.map((i) => i.id);
  if (ids.length === 0) return { ...page, items: [] };
  const links = await db.select().from(shopLinks).where(inArray(shopLinks.itemId, ids)).orderBy(asc(shopLinks.id));
  return {
    ...page,
    items: page.items.map((summary) => ({
      ...summary,
      links: links.filter((l) => l.itemId === summary.id).map(({ id, name, url }) => ({ id, name, url })),
    })),
  };
}

/** Everything about one wish: what a game page shows, plus where to buy it. */
export async function getWish(db: Db, id: number): Promise<WishDetail> {
  const [wish] = await toWishes(db, [await findWish(db, id)]);
  return { ...(await getItem(db, id, "wishlist")), links: wish!.links };
}

/** A wish may belong to a game you own or to another wish. */
async function checkParent(db: Db, kind: ItemKind, parentId: number | null): Promise<void> {
  if (parentId === null) return;
  if (kind === "base") throw invalid("parentId", "A base game cannot have a parent");
  const [parent] = await db.select({ id: items.id }).from(items).where(eq(items.id, parentId));
  if (!parent) throw invalid("parentId", "Parent game does not exist");
}

async function setLinks(db: Db, itemId: number, links: { name: string; url: string }[]): Promise<void> {
  await db.delete(shopLinks).where(eq(shopLinks.itemId, itemId));
  if (links.length) await db.insert(shopLinks).values(links.map((l) => ({ ...l, itemId })));
}

export async function createWish(db: Db, body: unknown): Promise<WishDetail> {
  const { links = [], ...input } = parse(wishCreate, body);
  const fields = columns(input);
  const id = await db.transaction(async (tx) => {
    await checkParent(tx, fields.kind ?? "base", fields.parentId ?? null);
    await checkItem(tx, fields, null, true);
    const [created] = await tx
      .insert(items)
      .values({ ...fields, title: input.title, status: "wishlist" })
      .returning({ id: items.id });
    await setTerms(tx, created!.id, input);
    await setLinks(tx, created!.id, links);
    return created!.id;
  });
  return getWish(db, id);
}

export async function updateWish(db: Db, id: number, body: unknown): Promise<WishDetail> {
  const { links, ...input } = parse(wishUpdate, body);
  const fields = columns(input);
  await db.transaction(async (tx) => {
    const next = { ...(await findWish(tx, id)), ...fields };
    await checkParent(tx, next.kind, next.parentId);
    await checkItem(tx, next, id, true);
    await tx.update(items).set({ ...fields, updatedAt: new Date().toISOString() }).where(eq(items.id, id));
    await setTerms(tx, id, input);
    await pruneTerms(tx);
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

/** Moves a wish into the collection. Shop links are kept, unshown, in case it is sent back. */
export async function acquireWish(db: Db, id: number): Promise<ItemDetail> {
  await findWish(db, id);
  const now = new Date().toISOString();
  // "Date added" means added to the collection, so it starts now.
  await db.update(items).set({ status: "owned", createdAt: now, updatedAt: now }).where(eq(items.id, id));
  return getItem(db, id);
}
