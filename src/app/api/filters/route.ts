import { getDb } from "@/server/db";
import { handle } from "@/server/http";
import { filterOptions } from "@/server/items";

export const dynamic = "force-dynamic";

export const GET = handle(() => Response.json(filterOptions(getDb())));
