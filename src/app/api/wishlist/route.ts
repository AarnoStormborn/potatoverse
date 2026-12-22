import { getDb } from "@/server/db";
import { handle, readJson } from "@/server/http";
import { createWish, listWishes } from "@/server/wishlist";

export const dynamic = "force-dynamic";

export const GET = handle(async () => Response.json(listWishes(getDb())));

export const POST = handle(async (request) => Response.json(createWish(getDb(), await readJson(request)), { status: 201 }));
