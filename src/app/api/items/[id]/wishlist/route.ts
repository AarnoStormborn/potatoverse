import { getDb } from "@/server/db";
import { handle, noContent, parseId } from "@/server/http";
import { sendToWishlist } from "@/server/items";

type Context = { params: Promise<{ id: string }> };

export const POST = handle<Context>(async (_request, { params }) => {
  await sendToWishlist(getDb(), parseId((await params).id));
  return noContent();
});
