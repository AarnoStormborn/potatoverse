import type { ItemFields, ItemKind, Priority, VideoType } from "./types";

export const KIND_LABELS: Record<ItemKind, string> = {
  base: "Base game",
  expansion: "Expansion",
  variant: "Variant",
  travel_pack: "Travel pack",
  accessory: "Accessory",
  other: "Other",
};

export const VIDEO_LABELS: Record<VideoType, string> = {
  tutorial: "How to play",
  gameplay: "Watch a game",
  review: "Reviews",
  other: "Popular and other",
};

function range(low: number | null, high: number | null, unit: string): string | null {
  const a = low ?? high;
  const b = high ?? low;
  if (a === null || b === null) return null;
  return `${a === b ? a : `${a} to ${b}`} ${unit}`;
}

export const playersLabel = (i: ItemFields) =>
  range(i.minPlayers, i.maxPlayers, (i.maxPlayers ?? i.minPlayers) === 1 ? "player" : "players");
export const timeLabel = (i: ItemFields) => range(i.minPlayTime, i.maxPlayTime, "min");

export const PRIORITY_LABELS: Record<Priority, string> = {
  most_wanted: "Most wanted",
  wanted: "Wanted",
  someday: "Someday",
};
