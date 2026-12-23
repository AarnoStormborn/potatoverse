# potatoverse

A single-user inventory for a board game collection. Next.js (App Router), TypeScript,
Turso (libSQL, which is SQLite) with Drizzle.

## Sign-in

Anyone can view the collection, including game details, photos and notes. Changing anything, the
wish list and MCP need the password in `POTATOVERSE_PASSWORD` (at least 8 characters). Locally, put it
in `.env.local` (see `.env.example`); when deployed, it is a Cloudflare secret. The browser keeps a
30-day cookie, and your password manager can save the password. API clients send
`Authorization: Bearer <password>`. Changing the password signs everyone out.

There is no limit on sign-in attempts, so choose one that is hard to guess, such as four unrelated words.

## MCP server

A Streamable HTTP MCP endpoint is served at `/api/mcp`, using the same password. For Claude Code,
with the password exported in your shell:

```sh
claude mcp add --transport http potatoverse http://localhost:3000/api/mcp \
  --header "Authorization: Bearer $POTATOVERSE_PASSWORD"
```

It can search and read the collection, add and change games, rulebooks, videos, notes and photos
(by web address), and manage the wish list. It cannot delete a whole game.

## Deployment (Cloudflare Workers + Turso)

The app runs on Workers through OpenNext. The database, including uploaded photos, lives in Turso.
Background and trade-offs are in [CLOUDFLARE.md](CLOUDFLARE.md).

1. Install the Turso CLI and sign up (`turso auth login` if you have an account):

   ```sh
   curl -sSfL https://get.tur.so/install.sh | bash
   turso auth signup
   ```

2. Create the database near you, either from your local data:

   ```sh
   sqlite3 data/potatoverse.db "PRAGMA wal_checkpoint(TRUNCATE)"
   turso db create potatoverse --from-file data/potatoverse.db
   ```

   or empty, with `turso db create potatoverse`.

3. Save its address and a token in a file that git and Next.js both ignore:

   ```sh
   (umask 077; printf 'TURSO_DATABASE_URL=%s\nTURSO_AUTH_TOKEN=%s\n' "$(turso db show potatoverse --url)" "$(turso db tokens create potatoverse)" > .env.turso-prod)
   ```

4. Sign in to Cloudflare. If `.env` or `.env.local` holds a `CLOUDFLARE_API_KEY`, remove it first,
   or Wrangler will try to use it instead.

   ```sh
   pnpm exec wrangler login
   ```

5. Set the three secrets. Each command prompts for the value; if asked to create the Worker, say
   yes. Use a different password from your local one.

   ```sh
   pnpm exec wrangler secret put TURSO_DATABASE_URL
   pnpm exec wrangler secret put TURSO_AUTH_TOKEN
   pnpm exec wrangler secret put POTATOVERSE_PASSWORD
   ```

6. Deploy. This builds, applies database migrations to Turso, then uploads:

   ```sh
   (set -a; . ./.env.turso-prod; pnpm run deploy)
   ```

Always deploy with `pnpm run deploy`: it empties the `.env` values that OpenNext copies into the
build. Running `opennextjs-cloudflare deploy` directly can upload your local secrets.

### Deploy from GitHub

`.github/workflows/ci.yml` runs lint, type check, tests and the Cloudflare build on every pull
request. A merge to `main` runs the same checks, then deploys. It needs a GitHub environment named
`production`, limited to `main`, with these secrets: `CLOUDFLARE_API_TOKEN` (from the "Edit
Cloudflare Workers" template), `CLOUDFLARE_ACCOUNT_ID`, `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.

Migrations are applied just before the new code goes live, so keep schema changes compatible with
the code that is already running.

### Preview locally

`pnpm preview` runs the build in the Workers runtime. It needs a Turso database (use a test one, not
production) and reads `.dev.vars`, which git ignores, with `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`
and `POTATOVERSE_PASSWORD`. Apply migrations to that database first:

```sh
(set -a; . ./.dev.vars; pnpm db:migrate)
```

## Run

Needs Node 22+ and pnpm.

```sh
pnpm install
pnpm seed        # optional invented sample games (--reset wipes the collection first)
pnpm dev         # http://localhost:3000
```

Production build on your own machine: `pnpm build && pnpm start`. Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`.

The server listens on 127.0.0.1 only. Set a password first (see below).

Data lives in `data/` (database and uploaded photos); back up that folder. Set `POTATOVERSE_DATA_DIR`
to move it. Run commands from the project root, because migrations are read from `./drizzle`.
After changing `src/server/schema.ts`, run `pnpm db:generate`; migrations apply on next start.

## Layout

| Path | Contents |
| --- | --- |
| `src/server/` | Schema, queries, validation, uploads |
| `src/app/api/` | REST route handlers |
| `src/lib/` | Shared types, browser API client, form conversion |
| `src/components/`, `src/app/` | UI (restyle here) |

## API

JSON in and out. Writes need `Content-Type: application/json` (except file upload).
Errors are `{ "error": string, "details"?: [{ "field", "message" }] }` with status 400, 403, 404, 413, 415 or 500.
Browser writes from other origins are refused.

| Method and path | Purpose |
| --- | --- |
| `GET /api/items` | List, filter, sort, paginate |
| `POST /api/items` | Create |
| `GET /api/items/:id` | Item with photos, rulebooks, videos, children |
| `PATCH /api/items/:id` | Partial update |
| `DELETE /api/items/:id` | Delete (children are kept and unlinked) |
| `GET`, `POST /api/items/:id/photos` | List; add by upload or URL |
| `PATCH`, `DELETE /api/items/:id/photos/:photoId` | `{ "isCover": true, "caption" }`; remove |
| `GET`, `POST /api/items/:id/rulebooks` | `{ "label", "url", "language" }` |
| `PATCH`, `DELETE /api/items/:id/rulebooks/:linkId` | Update; remove |
| `GET`, `POST /api/items/:id/videos` | `{ "title", "url", "type": "tutorial\|gameplay\|review\|other" }` |
| `PATCH`, `DELETE /api/items/:id/videos/:linkId` | Update; remove |
| `GET`, `POST /api/items/:id/notes` | `{ "body" }` |
| `PATCH`, `DELETE /api/items/:id/notes/:linkId` | Update; remove |
| `GET /api/filters` | Available filter values, with counts and ranges |
| `GET /api/uploads/:name` | Uploaded image |

### Item fields

`title` (required), `kind` (`base`, `expansion`, `variant`, `travel_pack`, `accessory`, `other`),
`parentId` (not allowed on `base`; no cycles), `description`, `year`, `minPlayers`, `maxPlayers`,
`minPlayTime`, `maxPlayTime` (minutes), `minAge`, `complexity` (1-5), `condition`, `shelfLocation`,
and the string lists `publishers`, `designers`, `categories`, `mechanics`
(a list in a PATCH replaces the old one). Unknown fields are rejected.

### List parameters

| Parameter | Matches |
| --- | --- |
| `q` | Text in title, description, any note, or a publisher/designer/category/mechanic name |
| `kind` | Repeatable |
| `players=N` | Supports N players |
| `playTimeMin`, `playTimeMax` | The item's whole time range is within these bounds (minutes) |
| `age=N` | Minimum age is N or lower |
| `complexityMin`, `complexityMax` | 1-5 |
| `publisher`, `designer`, `category`, `mechanic` | Exact name, any case; repeatable |
| `parent` | A parent item id, or `none` |
| `sort` | `title` (default), `year`, `complexity`, `playTime`, `players`, `createdAt`, `updatedAt` |
| `order` | `asc` (default) or `desc`; unknown values always sort last |
| `page`, `pageSize` | Default 1 and 24; `pageSize` at most 100 |

Repeated values within one parameter are OR; different parameters are AND. Items with no value for a
filtered field are excluded by that filter. Text search ignores case for ASCII letters only.

```sh
curl -H "Authorization: Bearer $POTATOVERSE_PASSWORD" 'http://localhost:3000/api/items?players=4&playTimeMax=60&mechanic=Trading'
curl -H "Authorization: Bearer $POTATOVERSE_PASSWORD" -X POST http://localhost:3000/api/items -H 'content-type: application/json' \
  -d '{"title":"Harbor Traders","minPlayers":2,"maxPlayers":4}'
curl -H "Authorization: Bearer $POTATOVERSE_PASSWORD" -X POST http://localhost:3000/api/items/1/photos -F file=@box.jpg -F isCover=true
```

### Uploads

JPEG, PNG, WebP or GIF up to 4 MB, identified by file content. Images are stored in the database under generated names.

## Wish list

Wishes are `items` rows with status `wishlist`, so the collection API never returns them.

| Endpoint | Purpose |
| --- | --- |
| `GET`, `POST /api/wishlist` | List (most wanted first); add |
| `GET`, `PATCH`, `DELETE /api/wishlist/:id` | Read, update, delete |
| `POST /api/wishlist/:id/acquire` | Move into the collection |

Fields: `title` (required), `kind`, `parentId` (a game you own), `description`, `priority`
(`most_wanted`, `wanted`, `someday`), `links` (`[{ "name", "url" }]`; a list replaces the old one).
