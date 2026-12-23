import { getDb } from "@/server/db";
import { handle } from "@/server/http";
import { filterOptions } from "@/server/items";

export const dynamic = "force-dynamic";

export const GET = handle(async () => Response.json(await filterOptions(getDb(), "wishlist")));
