import { getDb } from "@/server/db";
import { handle, parseId } from "@/server/http";
import { acquireWish } from "@/server/wishlist";

type Context = { params: Promise<{ id: string }> };

export const POST = handle<Context>(async (_request, { params }) =>
  Response.json(await acquireWish(getDb(), parseId((await params).id, "Wish"))),
);
