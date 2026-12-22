// Conversion between HTML form values and API payloads.
import { TERM_TYPES } from "./types";

export const NUMBER_FIELDS = [
  ["year", "Year"],
  ["minPlayers", "Min players"],
  ["maxPlayers", "Max players"],
  ["minPlayTime", "Min play time (minutes)"],
  ["maxPlayTime", "Max play time (minutes)"],
  ["minAge", "Min age"],
  ["complexity", "Complexity (1-5)"],
] as const;

export const TEXT_FIELDS = [
  ["condition", "Condition"],
  ["shelfLocation", "Shelf location"],
] as const;

export function formToPayload(form: FormData): Record<string, unknown> {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const numberOrNull = (name: string) => (text(name) === "" ? null : Number(text(name)));
  const payload: Record<string, unknown> = {
    title: text("title"),
    kind: text("kind"),
    parentId: numberOrNull("parentId"),
    description: text("description") || null,
  };
  for (const [name] of NUMBER_FIELDS) payload[name] = numberOrNull(name);
  for (const [name] of TEXT_FIELDS) payload[name] = text(name) || null;
  // One name per line, because publisher names can contain commas.
  for (const type of TERM_TYPES) {
    payload[type] = text(type)
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return payload;
}
