import { getDb } from "@/server/db";
import { handle, noContent, parseId, readJson } from "@/server/http";
import { deleteItem, getItem, updateItem } from "@/server/items";
import { itemUpdate, parse } from "@/server/validation";

type Context = { params: Promise<{ id: string }> };

export const GET = handle<Context>(async (_request, { params }) =>
  Response.json(await getItem(getDb(), parseId((await params).id))),
);

export const PATCH = handle<Context>(async (request, { params }) => {
  const id = parseId((await params).id);
  const patch = parse(itemUpdate, await readJson(request));
  return Response.json(await updateItem(getDb(), id, patch));
});

export const DELETE = handle<Context>(async (_request, { params }) => {
  await deleteItem(getDb(), parseId((await params).id));
  return noContent();
});
