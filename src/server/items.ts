import { and, asc, count, desc, eq, inArray, notExists, sql, type SQL } from "drizzle-orm";
import {
  TERM_TYPES,
  type FilterOptions,
  type ItemDetail,
  type ItemFields,
  type ItemKind,
  type ItemPage,
  type ItemSummary,
  type Photo,
  type SortField,
  type TermLists,
  type TermType,
} from "../lib/types";
import type { Db } from "./db";
import { invalid, notFound } from "./errors";
import { itemTerms, items, notes, photoFiles, photos, rulebooks, shopLinks, terms, videos } from "./schema";
import type { ItemInput, ItemPatch, ListQuery } from "./validation";

type ItemRow = typeof items.$inferSelect;
type PhotoRow = typeof photos.$inferSelect;

const owned = eq(items.status, "owned");
type Status = "owned" | "wishlist";

export function toPhoto(row: PhotoRow): Photo {
  return {
    id: row.id,
    url: row.source === "upload" ? `/api/uploads/${row.location}` : row.location,
    caption: row.caption,
    isCover: row.isCover,
    source: row.source,
  };
}

export async function findItem(db: Db, id: number, status: Status = "owned"): Promise<ItemRow> {
  const row = await db.select().from(items).where(and(eq(items.id, id), eq(items.status, status))).get();
  if (!row) throw notFound("Item");
  return row;
}

/** Owned or wished for: photos, notes and links can be kept on either. */
export async function findAny(db: Db, id: number): Promise<ItemRow> {
  const row = await db.select().from(items).where(eq(items.id, id)).get();
  if (!row) throw notFound("Item");
  return row;
}

export async function touchItem(db: Db, id: number): Promise<void> {
  await db.update(items).set({ updatedAt: new Date().toISOString() }).where(eq(items.id, id)).run();
}

// ---- Listing and filtering -------------------------------------------------

function termCondition(type: TermType, names: string[]): SQL {
  const keys = names.map((n) => n.trim().toLowerCase());
  return sql`exists (select 1 from ${itemTerms} join ${terms} on ${terms.id} = ${itemTerms.termId}
    where ${itemTerms.itemId} = ${items.id} and ${terms.type} = ${type} and ${inArray(terms.key, keys)})`;
}

// A single-ended range ("2 players", only min set) counts as exactly that value.
const lowPlayers = sql`coalesce(${items.minPlayers}, ${items.maxPlayers})`;
const highPlayers = sql`coalesce(${items.maxPlayers}, ${items.minPlayers})`;
const shortestTime = sql`coalesce(${items.minPlayTime}, ${items.maxPlayTime})`;
const longestTime = sql`coalesce(${items.maxPlayTime}, ${items.minPlayTime})`;

function conditions(query: ListQuery, status: Status): SQL | undefined {
  const list: (SQL | undefined)[] = [eq(items.status, status)];
  if (query.q) {
    const pattern = `%${query.q.replace(/[\\%_]/g, "\\$&")}%`;
    const like = (column: unknown) => sql`${column} like ${pattern} escape '\\'`;
    list.push(sql`(${like(items.title)} or ${like(items.description)}
      or exists (select 1 from ${notes} where ${notes.itemId} = ${items.id} and ${like(notes.body)})
      or exists (select 1 from ${itemTerms} join ${terms} on ${terms.id} = ${itemTerms.termId}
        where ${itemTerms.itemId} = ${items.id} and ${like(terms.name)}))`);
  }
  if (query.kind) list.push(inArray(items.kind, query.kind));
  if (query.players !== undefined) {
    list.push(sql`${lowPlayers} <= ${query.players} and ${highPlayers} >= ${query.players}`);
  }
  // The item's whole play-time range must fall inside the requested bounds.
  if (query.playTimeMin !== undefined) list.push(sql`${shortestTime} >= ${query.playTimeMin}`);
  if (query.playTimeMax !== undefined) list.push(sql`${longestTime} <= ${query.playTimeMax}`);
  // "age" is the youngest player at the table.
  if (query.age !== undefined) list.push(sql`${items.minAge} <= ${query.age}`);
  if (query.complexityMin !== undefined) list.push(sql`${items.complexity} >= ${query.complexityMin}`);
  if (query.complexityMax !== undefined) list.push(sql`${items.complexity} <= ${query.complexityMax}`);
  if (query.publisher) list.push(termCondition("publishers", query.publisher));
  if (query.designer) list.push(termCondition("designers", query.designer));
  if (query.category) list.push(termCondition("categories", query.category));
  if (query.mechanic) list.push(termCondition("mechanics", query.mechanic));
  if (query.parent === "none") list.push(sql`${items.parentId} is null`);
  else if (query.parent !== undefined) list.push(eq(items.parentId, query.parent));
  return and(...list);
}

const SORT_EXPRESSIONS: Record<SortField, SQL> = {
  title: sql`${items.title} collate nocase`,
  year: sql`${items.year}`,
  complexity: sql`${items.complexity}`,
  playTime: shortestTime,
  players: lowPlayers,
  createdAt: sql`${items.createdAt}`,
  updatedAt: sql`${items.updatedAt}`,
};

export async function listItems(db: Db, query: ListQuery, status: Status = "owned"): Promise<ItemPage> {
  const where = conditions(query, status);
  const total = (await db.select({ n: count() }).from(items).where(where))[0]!.n;
  const expression = SORT_EXPRESSIONS[query.sort];
  const direction = query.order === "desc" ? desc : asc;
  const rows = await db
    .select()
    .from(items)
    .where(where)
    // Items with no value for the sort field always come last.
    .orderBy(sql`${expression} is null`, direction(expression), sql`${items.title} collate nocase`, asc(items.id))
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize);
  return {
    items: await summarize(db, rows),
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.ceil(total / query.pageSize),
  };
}

export async function summarize(db: Db, rows: ItemRow[]): Promise<ItemSummary[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const termRows = await db
    .select({ itemId: itemTerms.itemId, type: terms.type, name: terms.name })
    .from(itemTerms)
    .innerJoin(terms, eq(terms.id, itemTerms.termId))
    .where(inArray(itemTerms.itemId, ids))
    .orderBy(asc(terms.key));
  const covers = await db
    .select()
    .from(photos)
    .where(and(inArray(photos.itemId, ids), eq(photos.isCover, true)));
  const parentIds = rows.flatMap((r) => (r.parentId === null ? [] : [r.parentId]));
  const parents = parentIds.length
    ? await db.select({ id: items.id, title: items.title, status: items.status }).from(items).where(inArray(items.id, parentIds))
    : [];

  return rows.map((row) => {
    const { status: _status, priority: _priority, ...fields } = row;
    const lists: TermLists = { publishers: [], designers: [], categories: [], mechanics: [] };
    for (const t of termRows) if (t.itemId === row.id) lists[t.type].push(t.name);
    const cover = covers.find((p) => p.itemId === row.id);
    return {
      ...fields,
      ...lists,
      // An owned game never names one that is only on the wish list: that list is private.
      parent:
        parents
          .filter((p) => p.id === row.parentId && (p.status === "owned" || row.status === "wishlist"))
          .map((p) => ({ id: p.id, title: p.title, wished: p.status === "wishlist" }))[0] ?? null,
      coverUrl: cover ? toPhoto(cover).url : null,
    };
  });
}

export async function getItem(db: Db, id: number, status: Status = "owned"): Promise<ItemDetail> {
  const row = await findItem(db, id, status);
  const children = await db
    .select()
    .from(items)
    .where(and(eq(items.parentId, id), status === "owned" ? owned : undefined))
    .orderBy(sql`${items.title} collate nocase`);
  const photoRows = await db.select().from(photos).where(eq(photos.itemId, id)).orderBy(asc(photos.id));
  return {
    ...(await summarize(db, [row]))[0]!,
    photos: photoRows.map(toPhoto),
    rulebooks: await db
      .select({ id: rulebooks.id, label: rulebooks.label, url: rulebooks.url, language: rulebooks.language })
      .from(rulebooks)
      .where(eq(rulebooks.itemId, id))
      .orderBy(asc(rulebooks.id)),
    videos: await db
      .select({ id: videos.id, title: videos.title, url: videos.url, type: videos.type })
      .from(videos)
      .where(eq(videos.itemId, id))
      .orderBy(asc(videos.id)),
    notes: await db
      .select({ id: notes.id, body: notes.body, createdAt: notes.createdAt, updatedAt: notes.updatedAt })
      .from(notes)
      .where(eq(notes.itemId, id))
      .orderBy(asc(notes.id)),
    children: (await summarize(db, children)).map(({ id, title, kind, coverUrl }) => ({
      id,
      title,
      kind,
      coverUrl,
      wished: children.find((c) => c.id === id)!.status === "wishlist",
    })),
  };
}

// ---- Writing ---------------------------------------------------------------

/** Cross-field rules, checked against the item as it will look after the write. */
export async function checkItem(
  db: Db,
  item: Partial<ItemFields>,
  id: number | null,
  /** Whether the parent may be a game that is only on the wish list. */
  wishedParent = false,
): Promise<void> {
  const { minPlayers, maxPlayers, minPlayTime, maxPlayTime, parentId, kind } = item;
  if (minPlayers != null && maxPlayers != null && minPlayers > maxPlayers) {
    throw invalid("maxPlayers", "Must be at least minPlayers");
  }
  if (minPlayTime != null && maxPlayTime != null && minPlayTime > maxPlayTime) {
    throw invalid("maxPlayTime", "Must be at least minPlayTime");
  }
  if (parentId == null) return;
  if ((kind ?? "base") === "base") throw invalid("parentId", "A base game cannot have a parent");
  // Walk up from the proposed parent to rule out cycles.
  let next: number | null = parentId;
  while (next !== null) {
    if (next === id) throw invalid("parentId", "An item cannot be its own parent or descendant");
    const [row]: { parentId: number | null }[] = await db
      .select({ parentId: items.parentId })
      .from(items)
      .where(and(eq(items.id, next), next === parentId && !wishedParent ? owned : undefined));
    if (!row) throw invalid("parentId", "Parent item does not exist");
    next = row.parentId;
  }
}

export async function setTerms(db: Db, itemId: number, input: ItemPatch): Promise<void> {
  for (const type of TERM_TYPES) {
    const names = input[type];
    if (names === undefined) continue;
    const ofType = db.select({ id: terms.id }).from(terms).where(eq(terms.type, type));
    await db.delete(itemTerms).where(and(eq(itemTerms.itemId, itemId), inArray(itemTerms.termId, ofType)));
    for (const name of names) {
      const key = name.toLowerCase();
      await db.insert(terms).values({ type, name, key }).onConflictDoNothing();
      const [term] = await db.select({ id: terms.id }).from(terms).where(and(eq(terms.type, type), eq(terms.key, key)));
      await db.insert(itemTerms).values({ itemId, termId: term!.id });
    }
  }
}

export async function pruneTerms(db: Db): Promise<void> {
  const used = db.select({ one: sql`1` }).from(itemTerms).where(eq(itemTerms.termId, terms.id));
  await db.delete(terms).where(notExists(used));
}

export function columns(input: ItemPatch) {
  const { publishers: _p, designers: _d, categories: _c, mechanics: _m, ...rest } = input;
  return rest;
}

export async function createItem(db: Db, input: ItemInput): Promise<ItemDetail> {
  const id = await db.transaction(async (tx) => {
    const fields = columns(input);
    await checkItem(tx, fields, null);
    const [created] = await tx.insert(items).values({ ...fields, title: input.title }).returning({ id: items.id });
    await setTerms(tx, created!.id, input);
    return created!.id;
  });
  return getItem(db, id);
}

export async function updateItem(db: Db, id: number, patch: ItemPatch): Promise<ItemDetail> {
  await db.transaction(async (tx) => {
    const current = await findItem(tx, id);
    const fields = columns(patch);
    // A link to a wished-for game that is already there may stay, but cannot be newly made.
    const unchanged = fields.parentId === undefined || fields.parentId === current.parentId;
    await checkItem(tx, { ...current, ...fields }, id, unchanged);
    await tx.update(items).set({ ...fields, updatedAt: new Date().toISOString() }).where(eq(items.id, id));
    await setTerms(tx, id, patch);
    await pruneTerms(tx);
  });
  return getItem(db, id);
}

/**
 * Removes a row and everything hanging off it. Done explicitly because foreign key enforcement
 * is a per-connection setting that a hosted database does not reliably keep. Children are kept.
 */
export async function deleteRecords(db: Db, id: number): Promise<void> {
  const uploaded = await db
    .select({ name: photos.location })
    .from(photos)
    .where(and(eq(photos.itemId, id), eq(photos.source, "upload")));
  if (uploaded.length) await db.delete(photoFiles).where(inArray(photoFiles.name, uploaded.map((p) => p.name)));
  for (const table of [itemTerms, photos, rulebooks, videos, notes, shopLinks]) {
    await db.delete(table).where(eq(table.itemId, id));
  }
  await db.update(items).set({ parentId: null }).where(eq(items.parentId, id));
  await db.delete(items).where(eq(items.id, id));
  await pruneTerms(db);
}

export async function deleteItem(db: Db, id: number): Promise<void> {
  await db.transaction(async (tx) => {
    await findItem(tx, id);
    await deleteRecords(tx, id);
  });
}

/** Puts an owned game back on the wish list with its expansions and variants, keeping everything about them. */
export async function sendToWishlist(db: Db, id: number): Promise<void> {
  await db.transaction(async (tx) => {
    await findItem(tx, id);
    const family = new Set([id]);
    // A set keeps growing while it is walked, so this reaches every generation.
    for (const next of family) {
      const children = await tx.select({ id: items.id }).from(items).where(and(eq(items.parentId, next), owned));
      for (const child of children) family.add(child.id);
    }
    await tx
      .update(items)
      .set({ status: "wishlist", updatedAt: new Date().toISOString() })
      .where(inArray(items.id, [...family]));
  });
}

// ---- Filter options --------------------------------------------------------

export async function filterOptions(db: Db, status: Status = "owned"): Promise<FilterOptions> {
  const listed = eq(items.status, status);
  const kinds = (await db
    .select({ value: items.kind, count: count() })
    .from(items)
    .where(listed)
    .groupBy(items.kind)) as { value: ItemKind; count: number }[];

  const termCounts = await db
    .select({ type: terms.type, value: terms.name, count: count() })
    .from(terms)
    .innerJoin(itemTerms, eq(itemTerms.termId, terms.id))
    .innerJoin(items, and(eq(items.id, itemTerms.itemId), listed))
    .groupBy(terms.id)
    .orderBy(asc(terms.key));
  const byType = (type: TermType) =>
    termCounts.filter((t) => t.type === type).map(({ value, count }) => ({ value, count }));

  const parents = await db.all<{ id: number; title: string; count: number }>(sql`
    select p.id as id, p.title as title, count(*) as count
    from ${items} as c join ${items} as p on p.id = c.parent_id
    where c.status = ${status} and p.status = 'owned'
    group by p.id order by p.title collate nocase`);

  const r = await db.get<Record<string, number | null>>(sql`
    select min(${lowPlayers}) as playersMin, max(${highPlayers}) as playersMax,
      min(${shortestTime}) as timeMin, max(${longestTime}) as timeMax,
      min(${items.minAge}) as ageMin, max(${items.minAge}) as ageMax,
      min(${items.complexity}) as complexityMin, max(${items.complexity}) as complexityMax,
      min(${items.year}) as yearMin, max(${items.year}) as yearMax
    from ${items} where ${listed}`);
  const range = (name: string) => ({ min: r[`${name}Min`] ?? null, max: r[`${name}Max`] ?? null });

  return {
    kinds,
    publishers: byType("publishers"),
    designers: byType("designers"),
    categories: byType("categories"),
    mechanics: byType("mechanics"),
    parents: parents.map(({ id, title, count }) => ({ id, title, count })),
    players: range("players"),
    playTime: range("time"),
    age: range("age"),
    complexity: range("complexity"),
    year: range("year"),
  };
}
