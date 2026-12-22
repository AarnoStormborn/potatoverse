// Tools for external agent clients. They call the same functions, with the same
// validation, as the web API.
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { ITEM_KINDS, SORT_FIELDS } from "../lib/types";
import { getDb } from "./db";
import { ApiError } from "./errors";
import { createItem, filterOptions, getItem, listItems, updateItem } from "./items";
import { linkStores } from "./links";
import { addUrlPhoto, deletePhoto, updatePhoto } from "./photos";
import {
  itemCreate,
  itemUpdate,
  noteCreate,
  noteUpdate,
  parseListQuery,
  photoUrlCreate,
  rulebookCreate,
  rulebookUpdate,
  videoCreate,
  videoUpdate,
  wishCreate,
  wishUpdate,
} from "./validation";
import { acquireWish, createWish, deleteWish, listWishes, updateWish } from "./wishlist";

const id = z.number().int().positive();
const gameId = id.describe("Id of the game or related item");
const listInput = z.strictObject({
  q: z.string().optional().describe("Text in title, description, notes or tags"),
  kind: z.array(z.enum(ITEM_KINDS)).optional(),
  players: z.number().int().optional().describe("Supports this many players"),
  playTimeMax: z.number().int().optional().describe("Minutes"),
  age: z.number().int().optional(),
  complexityMin: z.number().optional(),
  complexityMax: z.number().optional(),
  publisher: z.array(z.string()).optional(),
  designer: z.array(z.string()).optional(),
  category: z.array(z.string()).optional(),
  mechanic: z.array(z.string()).optional(),
  parent: z.union([z.literal("none"), id]).optional().describe('A parent id, or "none" for main games only'),
  sort: z.enum(SORT_FIELDS).optional(),
  order: z.enum(["asc", "desc"]).optional(),
  page: z.number().int().optional(),
  pageSize: z.number().int().optional(),
});

async function reply(run: () => unknown) {
  try {
    const result = (await run()) ?? { ok: true };
    return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
  } catch (error) {
    if (!(error instanceof ApiError)) console.error(error);
    const text =
      error instanceof ApiError ? JSON.stringify({ error: error.message, details: error.details }) : "Internal error";
    return { content: [{ type: "text" as const, text }], isError: true };
  }
}

export function registerTools(server: McpServer): void {
  const tool = <S extends z.ZodObject>(
    name: string,
    description: string,
    inputSchema: S,
    run: (input: z.output<S>) => unknown,
    hints: { readOnlyHint?: boolean; destructiveHint?: boolean } = {},
  ) =>
    // The SDK validates input against the schema first; widened here because it cannot infer a generic one.
    server.registerTool(name, { description, inputSchema: inputSchema as z.ZodObject, annotations: hints }, async (input) =>
      reply(() => run(input as z.output<S>)),
    );
  const read = { readOnlyHint: true };
  const destroys = { destructiveHint: true };

  tool("list_games", "Search and filter the collection", listInput, (input) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(input)) {
      for (const v of [value].flat()) if (v !== undefined) params.append(key, String(v));
    }
    return listItems(getDb(), parseListQuery(params));
  }, read);
  tool("get_game", "Full details: metadata, photos, rulebooks, videos, notes and related items", z.strictObject({ gameId }),
    (i) => getItem(getDb(), i.gameId), read);
  tool("list_filter_values", "Publishers, designers, categories, mechanics and parents in use", z.strictObject({}),
    () => filterOptions(getDb()), read);

  tool("create_game", "Add a game, expansion, variant, travel pack or accessory to the collection", itemCreate,
    (input) => createItem(getDb(), input));
  tool("update_game", "Change metadata. Only the fields sent change; a list replaces the old list",
    itemUpdate.extend({ gameId }), ({ gameId, ...patch }) => updateItem(getDb(), gameId, patch), destroys);

  const entries = [
    ["rulebook", "rulebooks", rulebookCreate, rulebookUpdate],
    ["video", "videos", videoCreate, videoUpdate],
    ["note", "notes", noteCreate, noteUpdate],
  ] as const;
  for (const [noun, store, create, update] of entries) {
    tool(`add_${noun}`, `Add a ${noun} to a game`, create.extend({ gameId }) as z.ZodObject,
      ({ gameId, ...body }) => linkStores[store].create(getDb(), gameId as number, body));
    tool(`update_${noun}`, `Change a ${noun}`, update.extend({ gameId, entryId: id }) as z.ZodObject,
      ({ gameId, entryId, ...body }) => linkStores[store].update(getDb(), gameId as number, entryId as number, body), destroys);
    tool(`delete_${noun}`, `Delete a ${noun}`, z.strictObject({ gameId, entryId: id }),
      (i) => linkStores[store].remove(getDb(), i.gameId, i.entryId), destroys);
  }

  tool("add_photo", "Add a photo by web address; isCover makes it the cover image", photoUrlCreate.extend({ gameId }),
    ({ gameId, ...photo }) => addUrlPhoto(getDb(), gameId, photo));
  tool("set_cover", "Make an existing photo the cover image", z.strictObject({ gameId, photoId: id }),
    (i) => updatePhoto(getDb(), i.gameId, i.photoId, { isCover: true }));
  tool("delete_photo", "Delete a photo", z.strictObject({ gameId, photoId: id }),
    (i) => deletePhoto(getDb(), i.gameId, i.photoId), destroys);

  tool("list_wishlist", "Games on the wish list, with shop links", z.strictObject({}), () => listWishes(getDb()), read);
  tool("add_wish", "Add a game to the wish list", wishCreate, (input) => createWish(getDb(), input));
  tool("update_wish", "Change a wish. A list of links replaces the old list", wishUpdate.extend({ wishId: id }),
    ({ wishId, ...patch }) => updateWish(getDb(), wishId, patch), destroys);
  tool("delete_wish", "Remove a wish", z.strictObject({ wishId: id }), (i) => deleteWish(getDb(), i.wishId), destroys);
  tool("acquire_wish", "Move a wish into the collection", z.strictObject({ wishId: id }),
    (i) => acquireWish(getDb(), i.wishId), destroys);
}
