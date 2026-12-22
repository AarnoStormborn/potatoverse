// Invented sample games. Run `pnpm seed`, or `pnpm seed --reset` to wipe the collection first.
// Uses Turso when TURSO_DATABASE_URL is set, otherwise the local file.
import "./env";
import { migrate } from "drizzle-orm/libsql/migrator";
import { getDb } from "../src/server/db";
import { deleteRecords } from "../src/server/items";
import { linkStores } from "../src/server/links";
import { items } from "../src/server/schema";
import { seed } from "../src/server/seed-data";

async function main() {
  const db = getDb();
  await migrate(db, { migrationsFolder: "drizzle" });
  const existing = await db.select({ id: items.id }).from(items);
  if (process.argv.includes("--reset")) {
    // A reset of a hosted database needs a second, deliberate flag.
    if (process.env.TURSO_DATABASE_URL && !process.argv.includes("--remote")) {
      console.error("This would delete everything in Turso. Add --remote if you mean it.");
      process.exit(1);
    }
    await db.transaction(async (tx) => {
      for (const { id } of existing) await deleteRecords(tx, id);
    });
  } else if (existing.length > 0) {
    console.error("The collection is not empty. Run `pnpm seed --reset` to delete everything and reseed.");
    process.exit(1);
  }
  console.log(`Seeded ${await seed(db, linkStores)} items.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
