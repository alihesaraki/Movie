# MOVIES watchlist - developer notes (English)

Setup and usage for owners: see [README.md](README.md).

Personal site to save watched movies and shows. Plain HTML/CSS/JavaScript (native ES modules), no build step.
The owner writes Persian; code and comments are English.

## Run
Double-click `start-movies.bat` (tiny local server, `serve.ps1`) **or** open `index.html` with VS Code *Live Server*.
It must be served over http (ES modules do not work from `file://`). Keep the same URL/port: the browser cache is per-origin.

## Project layout
```
index.html            page layout, dialogs, card <template>, <link rel="modulepreload"> list of every module
css/style.css         one stylesheet, numbered sections (base, controls, top bar, cards, dialogs, ...)
data/seed.json        589 starter titles, downloaded only when an empty account accepts the import
db/supabase.sql       tables `items`, `user_settings` + RLS policies (idempotent, safe to re-run)
img/                  site icon (favicon.ico, favicon-32.png, apple-touch-icon.png)
js/
  main.js             entry point: wires the modules together, nothing else
  core/               storage.js (localStorage wrapper + key names), dom.js
  utils/              pure helpers: text, dates, timing (debounce), images, save-file (save window / download), persian-keyboard
  domain/             pure rules, no DOM/network: progress.js, catalog.js (filter/group/sort), poster.js
  services/           outside world: connection.js (project URL + publishable key, typed at login), supabase.js (auth + REST),
                      user-settings.js (per-account OMDb key), omdb.js, tvmaze.js
  store/              items-store.js (in-memory list, local copy, unsaved ids), items-api.js (database CRUD)
  features/           sync.js, seasons.js (new-season logic), posters.js (OMDb queue), catalog-actions.js, backup.js,
                      year-screenshot.js (PNG picture of one year)
  ui/                 list.js, card.js, toolbar.js, view-state.js, dialogs.js (confirm + toast), status.js,
                      add-dialog.js, poster-dialog.js, progress-dialog.js, settings-dialog.js, login.js, back-to-top.js
```
Dependency direction: `ui → features → store/services → domain/utils/core`. `domain` and `utils` never touch the DOM or network.
**When you add or remove a file in `js/`, update the `modulepreload` list in `index.html`.**

## Data model (`items`, per user)
`id, type(movie|show), title, year, tmdb, imdb, poster, progress, seasons, created_at` - primary key (user_id, id).
- `poster = 'none'` means OMDb has no poster. A manual poster is a URL or a JPEG data URL (an uploaded file is center-cropped to 2:3 and shrunk to at most 300px wide).
- `progress` (shows only): empty = not marked, `'all'` = Completed, `'3'` = watched up to season 3,
  `'n5'` = completed 5 seasons and a newer one has aired. Old `'3:5'` values and the removed `'upcoming'` status are converted once.
- `seasons` = seasons whose first episode has aired (from TVmaze). Run `db/supabase.sql` once to add the column.

## Show progress rules (`domain/progress.js`, `features/seasons.js`)
- Reaching the last released season makes a show **Completed** (green).
- A **Completed** show whose new season has started airing becomes `5/6` in **purple**.
  Gray `Season 3/6` means a show you only partly watched. Marking it again manually clears the purple state.
- Every show is re-checked on TVmaze at most every 6 hours (one request per show). Filter "New season" lists the purple ones.
- The progress button and filter exist only in the **Shows** view.

## Layout
- The grid shows **8 titles per row** on desktop (6 below 900px, 4 below 640px, 3 below 440px). Columns, gap and poster ratio are
  CSS variables on `:root` (`--grid-columns`, `--grid-gap`, `--poster-ratio`); `ui/list.js` reads them, so change them only in `style.css`.
- Side margins: `--page-gutter` (8-20px, scales with the window) on both sides; `--page-max-width` (1720px) caps the width on very wide screens.
  `<main>` and the top bar use the same two variables, so their edges line up.
- Every poster box is a fixed 2:3 shape and the image is cropped to fill it (`object-fit: cover`), for uploads and URLs alike.

## Performance notes
- All year sections exist from the start with an estimated height (so the scrollbar thumb stays the same size while dragging);
  a section's cards are created only when it is within 2500px of the viewport (the first ~60 cards at once).
  Filtering and searching therefore stay fast with thousands of titles.
- One click listener for the whole list; cards are cloned from a `<template>`; posters use `loading="lazy"`.
- Missing posters are looked up on OMDb only for cards near the viewport, 8 at a time, once per title.
- The top bar is a solid color (no backdrop blur) so scrolling stays smooth.
- localStorage is written at most every 400 ms (and on page hide); database writes are one debounced upsert 3 s after the last change.
- The 60 KB starter list is a separate JSON file, downloaded only when needed. `modulepreload` fetches all modules in parallel.

## Behaviour
- Keys: **no key is stored in the source code**, so the repository can be public (GitHub Pages works). On the login screen the user types the Supabase
  project URL and *publishable* key (kept in this browser only; asked again on a new device) and, once, an OMDb key. The OMDb key is saved in the
  `user_settings` table (row-level security: only its owner can read it) and read automatically after every sign-in. To change it, sign in again with a new value.
  Never enter a Supabase secret / service_role key: the login form rejects it.
- Login: the first screen accepts an email or a username (`username@example.com`). There is no embedded account or password. Existing sessions resume. Use HTTPS or localhost; a Web Lock permits one active tab per origin to protect pending edits.
- Sync: pull at start, from Settings > Sync now, and when the tab returns after 5 minutes. Local edits win over the database copy.
- Search matches titles that START with the typed text; a Persian keyboard is converted to the English key on the same physical key.
- Cached items and pending edits are account-scoped. Re-run `db/supabase.sql` when upgrading: a private account revision avoids repeated full reads of unchanged catalogs. Without the version table, full reads remain enabled.
- Backup: Settings > Export / Import JSON (existing ids are skipped).
- Year picture: the camera icon next to a year draws every title of that year (poster + name, as currently filtered) into one PNG.
  Chrome/Edge open a "Save as" window so you choose the folder; other browsers download it to their downloads folder.
  Posters that cannot be loaded (blocked by the image host or not looked up yet) appear as a card with the title.
- Manual poster: hover a card and press ✎ (or "+ Poster" when none was found).
