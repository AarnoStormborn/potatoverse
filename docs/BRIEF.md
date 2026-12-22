# Potatoverse — project brief

A website to manage your own board game collection, including expansions, variants,
travel packs, etc., plus a wish list with links to specific websites.

## Requirements
- Full management of each game: photos and metadata (player count, publishers, etc.).
- Filtering wherever it is useful.
- Each game carries a link to its rulebook(s), and YouTube links: popular videos,
  suggested tutorials, gameplays.
- Expansions, variants, travel packs belong to / relate to a base game.
- Wish list with links to specific websites.
- Design: inspired by board games only. "Potatoverse" is just the project name; no potato
  theme, art, characters, puns or potato-derived palette (user feedback, 2026-12-22).
  Original art only; no copying of existing games' art or branding.
  The user wants to see several design variations before choosing one.

## Ownership (two agents work in parallel; stay in your folder)
- Design agent: `design/` only. Static mockups, no app code.
- Backend agent: everything else (the app at the repo root). Do not touch `design/`.

## Current phase
- Design: variations to choose from.
- Backend: metadata management and filtering. Wish list comes later (leave room for it
  in the data model, do not build it). No visual design yet; the chosen design is applied later.

## Shared vocabulary (use these field names in mockups and data model)
Item: title, kind (base | expansion | variant | travel_pack | accessory | other),
parent item, description, year, minPlayers, maxPlayers, minPlayTime, maxPlayTime
(minutes), minAge, complexity (1-5), publishers[], designers[], categories[],
mechanics[], photos[] (one is the cover), rulebooks[] (label, url, language),
videos[] (title, url, type: tutorial | gameplay | review | other), condition,
shelf location, notes.
