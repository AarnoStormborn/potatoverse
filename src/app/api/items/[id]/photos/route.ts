import { getDb } from "@/server/db";
import { ApiError } from "@/server/errors";
import { handle, parseId, readBody, readJson } from "@/server/http";
import { getItem } from "@/server/items";
import { addUploadPhoto, addUrlPhoto } from "@/server/photos";
import { MAX_UPLOAD_BYTES } from "@/server/uploads";
import { parse, photoUrlCreate } from "@/server/validation";

type Context = { params: Promise<{ id: string }> };

export const GET = handle<Context>(async (_request, { params }) =>
  Response.json((await getItem(getDb(), parseId((await params).id))).photos),
);

/** multipart/form-data (file, caption?, isCover?) uploads; application/json adds by URL. */
export const POST = handle<Context>(async (request, { params }) => {
  const id = parseId((await params).id);
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("multipart/form-data")) {
    const input = parse(photoUrlCreate, await readJson(request));
    return Response.json(await addUrlPhoto(getDb(), id, input), { status: 201 });
  }
  // Allow some room for the multipart envelope; the file itself is checked on save.
  const body = await readBody(request, MAX_UPLOAD_BYTES + 64 * 1024);
  const form = await new Response(body, { headers: { "content-type": type } }).formData().catch(() => {
    throw new ApiError(400, "Malformed multipart body");
  });
  const file = form.get("file");
  if (!(file instanceof Blob)) throw new ApiError(400, 'Missing "file" field');
  const caption = form.get("caption");
  const photo = await addUploadPhoto(getDb(), id, new Uint8Array(await file.arrayBuffer()), {
    caption: typeof caption === "string" ? caption.trim().slice(0, 200) || null : null,
    isCover: form.get("isCover") === "true",
  });
  return Response.json(photo, { status: 201 });
});
