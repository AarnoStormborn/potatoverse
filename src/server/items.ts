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
import { itemTerms, items, notes, photos, rulebooks, terms, videos } from "./schema";
import { removeUpload } from "./uploads";
import type { ItemInput, ItemPatch, ListQuery } from "./validation";

type ItemRow = typeof items.$inferSelect;
type PhotoRow = typeof photos.$inferSelect;

const owned = eq(items.status, "owned");

export function toPhoto(row: PhotoRow): Photo {
  return {
    id: row.id,
    url: row.source === "upload" ? `/api/uploads/${row.location}` : row.location,
    caption: row.caption,
    isCover: row.isCover,
    source: row.source,
  };
}

export function findItem(db: Db, id: number): ItemRow {
  const row = db.select().from(items).where(and(eq(items.id, id), owned)).get();
  if (!row) throw notFound("Item");
  return row;
}

export function touchItem(db: Db, id: number): void {
  db.update(items).set({ updatedAt: new Date().toISOString() }).where(eq(items.id, id)).run();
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

function conditions(query: ListQuery): SQL | undefined {
  const list: (SQL | undefined)[] = [owned];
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

export function listItems(db: Db, query: ListQuery): ItemPage {
  const where = conditions(query);
  const total = db.select({ n: count() }).from(items).where(where).get()!.n;
  const expression = SORT_EXPRESSIONS[query.sort];
  const direction = query.order === "desc" ? desc : asc;
  const rows = db
    .select()
    .from(items)
    .where(where)
    // Items with no value for the sort field always come last.
    .orderBy(sql`${expression} is null`, direction(expression), asc(items.id))
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize)
    .all();
  return {
    items: summarize(db, rows),
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.ceil(total / query.pageSize),
  };
}

function summarize(db: Db, rows: ItemRow[]): ItemSummary[] {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const termRows = db
    .select({ itemId: itemTerms.itemId, type: terms.type, name: terms.name })
    .from(itemTerms)
    .innerJoin(terms, eq(terms.id, itemTerms.termId))
    .where(inArray(itemTerms.itemId, ids))
    .orderBy(asc(terms.key))
    .all();
  const covers = db
    .select()
    .from(photos)
    .where(and(inArray(photos.itemId, ids), eq(photos.isCover, true)))
    .all();
  const parentIds = rows.flatMap((r) => (r.parentId === null ? [] : [r.parentId]));
  const parents = parentIds.length
    ? db.select({ id: items.id, title: items.title }).from(items).where(inArray(items.id, parentIds)).all()
    : [];

  return rows.map((row) => {
    const { status: _status, priority: _priority, ...fields } = row;
    const lists: TermLists = { publishers: [], designers: [], categories: [], mechanics: [] };
    for (const t of termRows) if (t.itemId === row.id) lists[t.type].push(t.name);
    const cover = covers.find((p) => p.itemId === row.id);
    return {
      ...fields,
      ...lists,
      parent: parents.find((p) => p.id === row.parentId) ?? null,
      coverUrl: cover ? toPhoto(cover).url : null,
    };
  });
}

export function getItem(db: Db, id: number): ItemDetail {
  const row = findItem(db, id);
  return {
    ...summarize(db, [row])[0]!,
    photos: db.select().from(photos).where(eq(photos.itemId, id)).orderBy(asc(photos.id)).all().map(toPhoto),
    rulebooks: db
      .select({ id: rulebooks.id, label: rulebooks.label, url: rulebooks.url, language: rulebooks.language })
      .from(rulebooks)
      .where(eq(rulebooks.itemId, id))
      .orderBy(asc(rulebooks.id))
      .all(),
    videos: db
      .select({ id: videos.id, title: videos.title, url: videos.url, type: videos.type })
      .from(videos)
      .where(eq(videos.itemId, id))
      .orderBy(asc(videos.id))
      .all(),
    notes: db
      .select({ id: notes.id, body: notes.body, createdAt: notes.createdAt, updatedAt: notes.updatedAt })
      .from(notes)
      .where(eq(notes.itemId, id))
      .orderBy(asc(notes.id))
      .all(),
    children: summarize(
      db,
      db
        .select()
        .from(items)
        .where(and(eq(items.parentId, id), owned))
        .orderBy(sql`${items.title} collate nocase`)
        .all(),
    ).map(({ id, title, kind, coverUrl }) => ({ id, title, kind, coverUrl })),
  };
}

// ---- Writing ---------------------------------------------------------------

/** Cross-field rules, checked against the item as it will look after the write. */
function checkItem(db: Db, item: Partial<ItemFields>, id: number | null): void {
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
    const row: { parentId: number | null } | undefined = db
      .select({ parentId: items.parentId })
      .from(items)
      .where(and(eq(items.id, next), owned))
      .get();
    if (!row) throw invalid("parentId", "Parent item does not exist");
    next = row.parentId;
  }
}

function setTerms(db: Db, itemId: number, input: ItemPatch): void {
  for (const type of TERM_TYPES) {
    const names = input[type];
    if (names === undefined) continue;
    const ofType = db.select({ id: terms.id }).from(terms).where(eq(terms.type, type));
    db.delete(itemTerms).where(and(eq(itemTerms.itemId, itemId), inArray(itemTerms.termId, ofType))).run();
    for (const name of names) {
      const key = name.toLowerCase();
      db.insert(terms).values({ type, name, key }).onConflictDoNothing().run();
      const term = db.select({ id: terms.id }).from(terms).where(and(eq(terms.type, type), eq(terms.key, key))).get()!;
      db.insert(itemTerms).values({ itemId, termId: term.id }).run();
    }
  }
}

function pruneTerms(db: Db): void {
  const used = db.select({ one: sql`1` }).from(itemTerms).where(eq(itemTerms.termId, terms.id));
  db.delete(terms).where(notExists(used)).run();
}

function columns(input: ItemPatch) {
  const { publishers: _p, designers: _d, categories: _c, mechanics: _m, ...rest } = input;
  return rest;
}

export function createItem(db: Db, input: ItemInput): ItemDetail {
  const id = db.transaction((tx) => {
    const fields = columns(input);
    checkItem(tx, fields, null);
    const { id } = tx.insert(items).values({ ...fields, title: input.title }).returning({ id: items.id }).get();
    setTerms(tx, id, input);
    return id;
  });
  return getItem(db, id);
}

export function updateItem(db: Db, id: number, patch: ItemPatch): ItemDetail {
  db.transaction((tx) => {
    const current = findItem(tx, id);
    const fields = columns(patch);
    checkItem(tx, { ...current, ...fields }, id);
    tx.update(items).set({ ...fields, updatedAt: new Date().toISOString() }).where(eq(items.id, id)).run();
    setTerms(tx, id, patch);
    pruneTerms(tx);
  });
  return getItem(db, id);
}

/** Children are kept; the foreign key clears their parentId. */
export function deleteItem(db: Db, id: number): void {
  const files = db.transaction((tx) => {
    findItem(tx, id);
    const uploaded = tx.select().from(photos).where(and(eq(photos.itemId, id), eq(photos.source, "upload"))).all();
    tx.delete(items).where(eq(items.id, id)).run();
    pruneTerms(tx);
    return uploaded.map((p) => p.location);
  });
  files.forEach(removeUpload);
}

// ---- Filter options --------------------------------------------------------

export function filterOptions(db: Db): FilterOptions {
  const kinds = db
    .select({ value: items.kind, count: count() })
    .from(items)
    .where(owned)
    .groupBy(items.kind)
    .all() as { value: ItemKind; count: number }[];

  const termCounts = db
    .select({ type: terms.type, value: terms.name, count: count() })
    .from(terms)
    .innerJoin(itemTerms, eq(itemTerms.termId, terms.id))
    .innerJoin(items, and(eq(items.id, itemTerms.itemId), owned))
    .groupBy(terms.id)
    .orderBy(asc(terms.key))
    .all();
  const byType = (type: TermType) =>
    termCounts.filter((t) => t.type === type).map(({ value, count }) => ({ value, count }));

  const parents = db.all<{ id: number; title: string; count: number }>(sql`
    select p.id as id, p.title as title, count(*) as count
    from ${items} as c join ${items} as p on p.id = c.parent_id
    where c.status = 'owned' and p.status = 'owned'
    group by p.id order by p.title collate nocase`);

  const r = db.get<Record<string, number | null>>(sql`
    select min(${lowPlayers}) as playersMin, max(${highPlayers}) as playersMax,
      min(${shortestTime}) as timeMin, max(${longestTime}) as timeMax,
      min(${items.minAge}) as ageMin, max(${items.minAge}) as ageMax,
      min(${items.complexity}) as complexityMin, max(${items.complexity}) as complexityMax,
      min(${items.year}) as yearMin, max(${items.year}) as yearMax
    from ${items} where ${owned}`);
  const range = (name: string) => ({ min: r[`${name}Min`] ?? null, max: r[`${name}Max`] ?? null });

  return {
    kinds,
    publishers: byType("publishers"),
    designers: byType("designers"),
    categories: byType("categories"),
    mechanics: byType("mechanics"),
    parents,
    players: range("players"),
    playTime: range("time"),
    age: range("age"),
    complexity: range("complexity"),
    year: range("year"),
  };
}
