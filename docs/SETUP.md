# Potatoverse

A locally run, single-user inventory for a board game collection. Next.js (App Router), TypeScript,
Turso (libSQL, which is SQLite) with Drizzle.

## Sign-in

Anyone can view the collection, including game details, photos and notes. Changing anything, the
wish list and MCP need the token in `POTATOVERSE_AUTH_TOKEN` (at least 16 characters). Locally, put it in
`.env.local` (see `.env.example`); when deployed, set it as an environment variable. The browser
asks for it once and keeps a 30-day cookie. API clients send `Authorization: Bearer <token>`.
Changing the token signs everyone out.

```sh
openssl rand -base64 32
```

## MCP server

A Streamable HTTP MCP endpoint is served at `/api/mcp`, using the same token. For Claude Code,
with the token exported in your shell:

```sh
claude mcp add --transport http potatoverse http://localhost:3000/api/mcp \
  --header "Authorization: Bearer $POTATOVERSE_AUTH_TOKEN"
```

It can search and read the collection, add and change games, rulebooks, videos, notes and photos
(by web address), and manage the wish list. It cannot delete a whole game.

## Deployment (Vercel + Turso)

The database, including uploaded photos, lives in Turso. Locally it is a file in `data/`.

1. Install the Turso CLI and sign up:

   ```sh
   brew install tursodatabase/tap/turso
   turso auth signup
   ```

2. Create the database, either from your local data:

   ```sh
   sqlite3 data/potatoverse.db "PRAGMA wal_checkpoint(TRUNCATE)"
   turso db create potatoverse --from-file data/potatoverse.db
   ```

   or empty, with `turso db create potatoverse`.

3. Get the address and a token:

   ```sh
   turso db show potatoverse --url
   turso db tokens create potatoverse
   ```

4. Import the GitHub repository in Vercel and set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` and
   `POTATOVERSE_AUTH_TOKEN` (use a new one, not your local token).

5. Deploy. The build applies database migrations. Set the Turso variables for Production only,
   or give Preview deployments their own database, so a branch cannot migrate your real data.

## Run

Needs Node 22+ and pnpm.

```sh
pnpm install
pnpm seed        # optional invented sample games (--reset wipes the collection first)
pnpm dev         # http://localhost:3000
```

Production: `pnpm build && pnpm start`. Checks: `pnpm test`, `pnpm typecheck`.

The server listens on 127.0.0.1 only. Set a sign-in token first (see below).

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
curl -H "Authorization: Bearer $POTATOVERSE_AUTH_TOKEN" 'http://localhost:3000/api/items?players=4&playTimeMax=60&mechanic=Trading'
curl -H "Authorization: Bearer $POTATOVERSE_AUTH_TOKEN" -X POST http://localhost:3000/api/items -H 'content-type: application/json' \
  -d '{"title":"Harbor Traders","minPlayers":2,"maxPlayers":4}'
curl -H "Authorization: Bearer $POTATOVERSE_AUTH_TOKEN" -X POST http://localhost:3000/api/items/1/photos -F file=@box.jpg -F isCover=true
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
