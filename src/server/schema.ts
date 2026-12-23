import { sql } from "drizzle-orm";
import { type AnySQLiteColumn, blob, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { ITEM_KINDS, TERM_TYPES, VIDEO_TYPES } from "../lib/types";

const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;

export const items = sqliteTable(
  "items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    // The collection API reads only "owned" rows; the wish list reads only "wishlist" rows.
    status: text("status", { enum: ["owned", "wishlist"] }).notNull().default("owned"),
    // No longer used. Kept so that dropping it does not need a migration.
    priority: text("priority"),
    title: text("title").notNull(),
    kind: text("kind", { enum: ITEM_KINDS }).notNull().default("base"),
    parentId: integer("parent_id").references((): AnySQLiteColumn => items.id, { onDelete: "set null" }),
    description: text("description"),
    year: integer("year"),
    minPlayers: integer("min_players"),
    maxPlayers: integer("max_players"),
    minPlayTime: integer("min_play_time"),
    maxPlayTime: integer("max_play_time"),
    minAge: integer("min_age"),
    complexity: real("complexity"),
    condition: text("condition"),
    shelfLocation: text("shelf_location"),
    createdAt: text("created_at").notNull().default(now),
    updatedAt: text("updated_at").notNull().default(now),
  },
  (t) => [index("items_parent_idx").on(t.parentId), index("items_kind_idx").on(t.kind)],
);

// Publishers, designers, categories and mechanics share one shape.
export const terms = sqliteTable(
  "terms",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    type: text("type", { enum: TERM_TYPES }).notNull(),
    name: text("name").notNull(),
    // Lowercased name, for case-insensitive uniqueness and lookup (including non-ASCII).
    key: text("key").notNull(),
  },
  (t) => [uniqueIndex("terms_type_key_idx").on(t.type, t.key)],
);

export const itemTerms = sqliteTable(
  "item_terms",
  {
    itemId: integer("item_id").notNull().references(() => items.id, { onDelete: "cascade" }),
    termId: integer("term_id").notNull().references(() => terms.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.termId] }), index("item_terms_term_idx").on(t.termId)],
);

const itemRef = () => integer("item_id").notNull().references(() => items.id, { onDelete: "cascade" });

export const photos = sqliteTable(
  "photos",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    itemId: itemRef(),
    source: text("source", { enum: ["upload", "url"] }).notNull(),
    // Upload: file name inside the uploads directory. URL: the full http(s) URL.
    location: text("location").notNull(),
    caption: text("caption"),
    isCover: integer("is_cover", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    index("photos_item_idx").on(t.itemId),
    uniqueIndex("photos_one_cover_idx").on(t.itemId).where(sql`is_cover = 1`),
  ],
);

export const rulebooks = sqliteTable(
  "rulebooks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    itemId: itemRef(),
    label: text("label").notNull(),
    url: text("url").notNull(),
    language: text("language"),
  },
  (t) => [index("rulebooks_item_idx").on(t.itemId)],
);

export const videos = sqliteTable(
  "videos",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    itemId: itemRef(),
    title: text("title").notNull(),
    url: text("url").notNull(),
    type: text("type", { enum: VIDEO_TYPES }).notNull().default("other"),
  },
  (t) => [index("videos_item_idx").on(t.itemId)],
);

export const notes = sqliteTable(
  "notes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    itemId: itemRef(),
    body: text("body").notNull(),
    createdAt: text("created_at").notNull().default(now),
    updatedAt: text("updated_at").notNull().default(now).$onUpdate(() => new Date().toISOString()),
  },
  (t) => [index("notes_item_idx").on(t.itemId)],
);

export const shopLinks = sqliteTable(
  "shop_links",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    itemId: itemRef(),
    name: text("name").notNull(),
    url: text("url").notNull(),
  },
  (t) => [index("shop_links_item_idx").on(t.itemId)],
);

// The bytes of uploaded photos; `photos.location` holds the name.
export const photoFiles = sqliteTable("photo_files", {
  name: text("name").primaryKey(),
  contentType: text("content_type").notNull(),
  bytes: blob("bytes", { mode: "buffer" }).notNull(),
});
