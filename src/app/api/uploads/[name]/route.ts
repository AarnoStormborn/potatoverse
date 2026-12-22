import { getDb } from "@/server/db";
import { notFound } from "@/server/errors";
import { handle } from "@/server/http";
import { readUpload } from "@/server/uploads";

type Context = { params: Promise<{ name: string }> };

export const GET = handle<Context>(async (_request, { params }) => {
  const file = await readUpload(getDb(), (await params).name);
  if (!file) throw notFound("File");
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "content-type": file.contentType,
      "x-content-type-options": "nosniff",
      "cache-control": "private, max-age=31536000, immutable",
    },
  });
});
