import { getDb } from "@/server/db";
import { handle, parseId, readJson } from "@/server/http";
import { linkStores } from "@/server/links";

type Context = { params: Promise<{ id: string }> };

export const GET = handle<Context>(async (_request, { params }) =>
  Response.json(await linkStores.rulebooks.list(getDb(), parseId((await params).id))),
);

export const POST = handle<Context>(async (request, { params }) => {
  const id = parseId((await params).id);
  return Response.json(await linkStores.rulebooks.create(getDb(), id, await readJson(request)), { status: 201 });
});
