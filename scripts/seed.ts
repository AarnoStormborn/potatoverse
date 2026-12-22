// Invented sample games. Run `pnpm seed`, or `pnpm seed --reset` to wipe the collection first.
import { getDb } from "../src/server/db";
import { linkStores } from "../src/server/links";
import { seed } from "../src/server/seed-data";
import { items, photos, terms } from "../src/server/schema";
import { removeUpload } from "../src/server/uploads";
import { eq } from "drizzle-orm";

const db = getDb();
if (process.argv.includes("--reset")) {
  db.select().from(photos).where(eq(photos.source, "upload")).all().forEach((p) => removeUpload(p.location));
  db.delete(items).run();
  db.delete(terms).run();
} else if (db.select({ id: items.id }).from(items).limit(1).all().length > 0) {
  console.error("The collection is not empty. Run `pnpm seed --reset` to delete everything and reseed.");
  process.exit(1);
}
console.log(`Seeded ${seed(db, linkStores)} items.`);
