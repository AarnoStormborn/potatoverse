# Why and how the app moved from Vercel to Cloudflare

Steps 1 and 2 are done on the `cloudflare` branch; [SETUP.md](SETUP.md) has the deployment commands. Based on Cloudflare, OpenNext and Turso docs read on
2026-12-23.

## Decisions

| Question | Recommendation | Why |
| --- | --- | --- |
| Adapter | OpenNext (`@opennextjs/cloudflare`) | Runs the normal `next build`. Cloudflare's default is now vinext, but it is a beta reimplementation of Next.js. |
| Database | Keep Turso | No data or schema change. D1 would need photos moved to R2 (2 MB row limit) and the transactions rewritten. |
| `proxy.ts` | Remove it | Its support in OpenNext is experimental. The API already checks every request itself. |
| Plan | Start on Free, expect Paid ($5/month) | Free allows 10 ms CPU per request, which server-rendered Next.js may exceed. Measure first. |

## Trial results (2026-12-23)

`pnpm preview` against a test Turso database: sign-in, read-only mode, writes in transactions, a 1 MB
photo upload and MCP all work. Upload size is 1.2 MB compressed. Two things needed fixing:

- MCP failed until `@modelcontextprotocol/server` joined `serverExternalPackages`.
- OpenNext copies `.env` and `.env.local` values into the Worker, including the local sign-in token.
  `scripts/strip-env.ts` empties them, so deploy only with `pnpm run deploy`.

Still to do: steps 3 to 7. CPU time can only be measured on a live Worker.
Writes took 0.5 to 2.7 s from this machine to a database in eu-west-1; put the database near you.

## Code changes

1. **Adapter.** Add `@opennextjs/cloudflare` and `wrangler` (3.99+). Add `wrangler.jsonc`
   (`nodejs_compat`, `global_fetch_strictly_public`, a current compatibility date),
   `open-next.config.ts`, `public/_headers` for static caching, and `preview`/`deploy` scripts.
   Ignore `.open-next/` and `.dev.vars`. No R2 cache is needed: no page uses incremental caching.
2. **Remove `src/proxy.ts`.** Move the redirect for `/wishlist`, `/items/new` and `/items/[id]/edit`
   into server layouts. API routes are already covered by `handle()`, and MCP by its own check. Add a
   test that fails if a route is exported without one of these.
3. **Database client** (`src/server/db.ts`). Workers cannot open `file:` databases and need
   libSQL's web client. Keep the local file for `next dev`. Try `serverExternalPackages:
   ["@libsql/client"]` so OpenNext picks the Workers build; if that fails, import
   `@libsql/client/web` when a Turso URL is set. Create the client per request.
4. **Missing-database guard.** It checks `VERCEL`. Change it to fail whenever a production Worker has
   no `TURSO_DATABASE_URL`.
5. **Migrations.** Take `tsx scripts/migrate.ts` out of `build`, and run `pnpm db:migrate` as its own
   deploy step.
6. **Docs.** Replace the Vercel steps in `SETUP.md`.

Expected to work unchanged, to be confirmed in the preview: `node:crypto` sign-in, photo upload and
serving, the MCP endpoint. The 4 MB photo limit can stay (it was set for Vercel).

## Steps

1. **Spike on a branch.** Make changes 1 to 3, create a test Turso database, run `pnpm preview`
   (the real Workers runtime). Check sign-in, read-only mode, a photo upload, one write inside a
   transaction and an MCP call. Stop here if the database client or MCP fails.
2. **Finish** changes 4 to 6 and run the tests.
3. **Create the production database** (you):
   `turso db create potatoverse --from-file data/potatoverse.db`, after
   `sqlite3 data/potatoverse.db "PRAGMA wal_checkpoint(TRUNCATE)"`.
4. **Set secrets** (you): `wrangler secret put` for `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` and a new
   `POTATOVERSE_AUTH_TOKEN`.
5. **First deploy:** `pnpm run deploy` with the Turso variables set; it applies migrations.
6. **Check the live site:** signed out and signed in, that the session cookie is marked `Secure`, then CPU time in the Workers dashboard. Move to
   Paid if requests fail with CPU limit errors.
7. **Automate** (optional): connect the GitHub repo in Workers Builds, running
   `pnpm run deploy` with the Turso variables available to the build.

## Risks

- libSQL on OpenNext is not documented by either project, hence the spike.
- Without `proxy.ts` there is one layer of access checks instead of two.
- The sign-in endpoint will be public. The long random token is the protection; a Cloudflare rate
  limiting rule on `/api/login` is a cheap extra.
- Rollback: the Turso database is the same on either host, so going back to Vercel needs only code.

## Sources

- https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/
- https://opennext.js.org/cloudflare and /get-started, /howtos/workerd
- https://developers.cloudflare.com/workers/platform/limits/ and /pricing/
- https://developers.cloudflare.com/d1/platform/limits/
- https://developers.cloudflare.com/workers/databases/third-party-integrations/turso/
