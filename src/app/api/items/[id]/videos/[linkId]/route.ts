import { getDb } from "@/server/db";
import { handle, noContent, parseId, readJson } from "@/server/http";
import { linkStores } from "@/server/links";

type Context = { params: Promise<{ id: string; linkId: string }> };

export const PATCH = handle<Context>(async (request, { params }) => {
  const { id, linkId } = await params;
  const body = await readJson(request);
  return Response.json(await linkStores.videos.update(getDb(), parseId(id), parseId(linkId, "Video"), body));
});

export const DELETE = handle<Context>(async (_request, { params }) => {
  const { id, linkId } = await params;
  await linkStores.videos.remove(getDb(), parseId(id), parseId(linkId, "Video"));
  return noContent();
});
