import { readFile } from "node:fs/promises";
import { notFound } from "@/server/errors";
import { handle } from "@/server/http";
import { uploadPath } from "@/server/uploads";

type Context = { params: Promise<{ name: string }> };

export const GET = handle<Context>(async (_request, { params }) => {
  const target = uploadPath((await params).name);
  if (!target) throw notFound("File");
  const bytes = await readFile(/* turbopackIgnore: true */ target.path).catch(() => {
    throw notFound("File");
  });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": target.contentType,
      "x-content-type-options": "nosniff",
      "cache-control": "private, max-age=31536000, immutable",
    },
  });
});
