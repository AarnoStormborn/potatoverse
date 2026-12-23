import { getDb } from "@/server/db";
import { handle } from "@/server/http";
import { parseListQuery } from "@/server/validation";
import { searchWishes } from "@/server/wishlist";

export const GET = handle(async (request) =>
  Response.json(await searchWishes(getDb(), parseListQuery(new URL(request.url).searchParams))),
);
