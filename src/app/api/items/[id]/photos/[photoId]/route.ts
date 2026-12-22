import { getDb } from "@/server/db";
import { handle, noContent, parseId, readJson } from "@/server/http";
import { deletePhoto, updatePhoto } from "@/server/photos";
import { parse, photoUpdate } from "@/server/validation";

type Context = { params: Promise<{ id: string; photoId: string }> };

export const PATCH = handle<Context>(async (request, { params }) => {
  const { id, photoId } = await params;
  const input = parse(photoUpdate, await readJson(request));
  return Response.json(await updatePhoto(getDb(), parseId(id), parseId(photoId, "Photo"), input));
});

export const DELETE = handle<Context>(async (_request, { params }) => {
  const { id, photoId } = await params;
  await deletePhoto(getDb(), parseId(id), parseId(photoId, "Photo"));
  return noContent();
});
