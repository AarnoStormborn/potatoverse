// Applies pending migrations to Turso, or to the local file. Runs before dev and start, and in
// deploy with --remote, which refuses to fall back to the local file.
import "./env";
import { migrate } from "drizzle-orm/libsql/migrator";
import { getDb } from "../src/server/db";

async function main() {
  if (process.argv.includes("--remote") && !process.env.TURSO_DATABASE_URL?.trim()) {
    throw new Error("TURSO_DATABASE_URL is not set, so there is no database to deploy against");
  }
  await migrate(getDb(), { migrationsFolder: "drizzle" });
  console.log(`Database is up to date (${process.env.TURSO_DATABASE_URL ? "Turso" : "local file"}).`);
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
