// Applies pending migrations to Turso, or to the local file. Runs before dev, start and build.
import "./env";
import { migrate } from "drizzle-orm/libsql/migrator";
import { getDb } from "../src/server/db";

async function main() {
  await migrate(getDb(), { migrationsFolder: "drizzle" });
  console.log(`Database is up to date (${process.env.TURSO_DATABASE_URL ? "Turso" : "local file"}).`);
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
