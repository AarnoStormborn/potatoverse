// Shared by server and client. Keep free of runtime dependencies.
export const ITEM_KINDS = ["base", "expansion", "variant", "travel_pack", "accessory", "other"] as const;
export const VIDEO_TYPES = ["tutorial", "gameplay", "review", "other"] as const;
export const TERM_TYPES = ["publishers", "designers", "categories", "mechanics"] as const;
export const SORT_FIELDS = ["title", "year", "complexity", "playTime", "players", "createdAt", "updatedAt"] as const;

export const PRIORITIES = ["most_wanted", "wanted", "someday"] as const;

export type Priority = (typeof PRIORITIES)[number];
export type ItemKind = (typeof ITEM_KINDS)[number];
export type VideoType = (typeof VIDEO_TYPES)[number];
export type TermType = (typeof TERM_TYPES)[number];
export type SortField = (typeof SORT_FIELDS)[number];

export interface Photo {
  id: number;
  url: string;
  caption: string | null;
  isCover: boolean;
  source: "upload" | "url";
}
export interface Rulebook {
  id: number;
  label: string;
  url: string;
  language: string | null;
}
export interface Video {
  id: number;
  title: string;
  url: string;
  type: VideoType;
}
export interface Note {
  id: number;
  body: string;
  createdAt: string;
  updatedAt: string;
}
export interface ItemFields {
  title: string;
  kind: ItemKind;
  parentId: number | null;
  description: string | null;
  year: number | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  minPlayTime: number | null;
  maxPlayTime: number | null;
  minAge: number | null;
  complexity: number | null;
  condition: string | null;
  shelfLocation: string | null;
}
export type TermLists = Record<TermType, string[]>;

export interface ItemSummary extends ItemFields, TermLists {
  id: number;
  parent: { id: number; title: string } | null;
  coverUrl: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface ItemDetail extends ItemSummary {
  photos: Photo[];
  rulebooks: Rulebook[];
  videos: Video[];
  notes: Note[];
  children: { id: number; title: string; kind: ItemKind; coverUrl: string | null }[];
}
export interface ItemPage {
  items: ItemSummary[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}
export interface Range {
  min: number | null;
  max: number | null;
}
export interface FilterOptions {
  kinds: { value: ItemKind; count: number }[];
  publishers: { value: string; count: number }[];
  designers: { value: string; count: number }[];
  categories: { value: string; count: number }[];
  mechanics: { value: string; count: number }[];
  parents: { id: number; title: string; count: number }[];
  players: Range;
  playTime: Range;
  age: Range;
  complexity: Range;
  year: Range;
}
export interface ShopLink {
  id: number;
  name: string;
  url: string;
}
export interface Wish {
  id: number;
  title: string;
  kind: ItemKind;
  parentId: number | null;
  parent: { id: number; title: string } | null;
  description: string | null;
  priority: Priority;
  links: ShopLink[];
}
