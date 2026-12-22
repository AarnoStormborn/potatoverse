import { z } from "zod";
import { ITEM_KINDS, PRIORITIES, SORT_FIELDS, VIDEO_TYPES } from "../lib/types";
import { ApiError } from "./errors";

export function isHttpUrl(value: string): boolean {
  // Require "//" explicitly: the URL parser would otherwise accept "http:foo".
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    return new URL(value).hostname !== "";
  } catch {
    return false;
  }
}

export const httpUrl = z
  .string()
  .trim()
  .max(2048)
  .refine(isHttpUrl, "Must be an http or https URL");

const required = (max: number) => z.string().trim().min(1, "Required").max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => v || null)
    .optional();
const optionalInt = (min: number, max: number) => z.number().int().min(min).max(max).nullable().optional();
const names = z
  .array(required(100))
  .max(50)
  .transform((list) => [...new Map(list.map((n) => [n.toLowerCase(), n])).values()])
  .optional();

const itemShape = {
  title: required(200),
  kind: z.enum(ITEM_KINDS).optional(),
  parentId: z.number().int().positive().nullable().optional(),
  description: optionalText(10_000),
  year: optionalInt(-5000, 2200),
  minPlayers: optionalInt(1, 1000),
  maxPlayers: optionalInt(1, 1000),
  minPlayTime: optionalInt(1, 100_000),
  maxPlayTime: optionalInt(1, 100_000),
  minAge: optionalInt(0, 120),
  complexity: z.number().min(1).max(5).nullable().optional(),
  condition: optionalText(100),
  shelfLocation: optionalText(100),
  publishers: names,
  designers: names,
  categories: names,
  mechanics: names,
};

export const itemCreate = z.strictObject(itemShape);
export const itemUpdate = z.strictObject({ ...itemShape, title: itemShape.title.optional() });
export type ItemInput = z.infer<typeof itemCreate>;
export type ItemPatch = z.infer<typeof itemUpdate>;

export const rulebookCreate = z.strictObject({
  label: required(200),
  url: httpUrl,
  language: optionalText(50),
});
export const rulebookUpdate = rulebookCreate.partial();

export const videoCreate = z.strictObject({
  title: required(200),
  url: httpUrl,
  type: z.enum(VIDEO_TYPES).optional(),
});
export const videoUpdate = videoCreate.partial();

export const noteCreate = z.strictObject({ body: required(10_000) });
export const noteUpdate = noteCreate.partial();

const shopLink = z.strictObject({ name: required(100), url: httpUrl });
const wishShape = {
  title: required(200),
  kind: z.enum(ITEM_KINDS).optional(),
  parentId: z.number().int().positive().nullable().optional(),
  description: optionalText(2_000),
  priority: z.enum(PRIORITIES).optional(),
  // A list replaces all shop links of the wish.
  links: z.array(shopLink).max(20).optional(),
};
export const wishCreate = z.strictObject(wishShape);
export const wishUpdate = z.strictObject({ ...wishShape, title: wishShape.title.optional() });

export const photoUrlCreate = z.strictObject({
  url: httpUrl,
  caption: optionalText(200),
  isCover: z.boolean().optional(),
});
export const photoUpdate = z.strictObject({
  caption: optionalText(200),
  // A cover is changed by choosing another one, so only `true` is accepted.
  isCover: z.literal(true).optional(),
});

// Query string -> list filter. Empty values are ignored so HTML forms can submit blank fields.
const num = (schema: z.ZodNumber) => z.coerce.number().pipe(schema).optional();
const int = () => z.number().int().min(0).max(100_000);
const many = <T extends z.ZodType>(schema: T) => z.array(schema).max(50).optional();

export const listQuery = z.strictObject({
  q: z.string().trim().max(200).optional(),
  kind: many(z.enum(ITEM_KINDS)),
  players: num(int().min(1)),
  playTimeMin: num(int()),
  playTimeMax: num(int()),
  age: num(int()),
  complexityMin: num(z.number().min(1).max(5)),
  complexityMax: num(z.number().min(1).max(5)),
  publisher: many(z.string().max(100)),
  designer: many(z.string().max(100)),
  category: many(z.string().max(100)),
  mechanic: many(z.string().max(100)),
  parent: z.union([z.literal("none"), z.coerce.number().int().positive()]).optional(),
  sort: z.enum(SORT_FIELDS).default("title"),
  order: z.enum(["asc", "desc"]).default("asc"),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(24),
});
export type ListQuery = z.infer<typeof listQuery>;

const REPEATABLE = new Set(["kind", "publisher", "designer", "category", "mechanic"]);

export function parseListQuery(params: URLSearchParams): ListQuery {
  const raw: Record<string, unknown> = Object.create(null);
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key).filter((v) => v.trim() !== "");
    if (values.length === 0) continue;
    raw[key] = REPEATABLE.has(key) ? values : values[values.length - 1];
  }
  return parse(listQuery, { ...raw });
}

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  throw new ApiError(
    400,
    "Validation failed",
    result.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
  );
}
