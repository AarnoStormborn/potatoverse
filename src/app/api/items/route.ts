import { getDb } from "@/server/db";
import { handle, readJson } from "@/server/http";
import { createItem, listItems } from "@/server/items";
import { itemCreate, parse, parseListQuery } from "@/server/validation";

export const GET = handle(async (request) =>
  Response.json(await listItems(getDb(), parseListQuery(new URL(request.url).searchParams))),
);

export const POST = handle(async (request) => {
  const input = parse(itemCreate, await readJson(request));
  return Response.json(await createItem(getDb(), input), { status: 201 });
});
