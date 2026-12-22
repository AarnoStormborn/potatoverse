import { getDb } from "@/server/db";
import { handle, noContent, parseId, readJson } from "@/server/http";
import { deleteWish, getWish, updateWish } from "@/server/wishlist";

type Context = { params: Promise<{ id: string }> };

export const GET = handle<Context>(async (_request, { params }) =>
  Response.json(await getWish(getDb(), parseId((await params).id, "Wish"))),
);

export const PATCH = handle<Context>(async (request, { params }) => {
  const id = parseId((await params).id, "Wish");
  return Response.json(await updateWish(getDb(), id, await readJson(request)));
});

export const DELETE = handle<Context>(async (_request, { params }) => {
  await deleteWish(getDb(), parseId((await params).id, "Wish"));
  return noContent();
});
