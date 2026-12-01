# Personal Website Codebase Guide

This document explains how the site is structured, how data and auth flow through the app, and how each major file contributes to behavior.

The route descriptions below cover the full-screen desk homepage and Studio. See the [November 18 production audit](docs/PERFORMANCE_AUDIT.md) for measurements of the earlier automatic WebGL homepage.

## 1) What this project is

This is a **Next.js 14 App Router** project for a personal website with:

- Public pages: home, writings archive, an interactive 3D travel globe of geolocated photos, a photography mosaic, individual writing pages, and experience
- A single-line home activity ribbon that shows compact Spotify now-playing + Duolingo streak summaries with expandable details
- An owner-only Studio at `/admin` for writing, photography, and chess
- Supabase-backed storage for posts, travel media, and editor permissions
- A Markdown-first writer with inline Visual editing, draft autosave, and publication controls

The site is intentionally minimal and server-rendered where possible.

## 2) Tech stack

- Framework: `next@14.2.35` (App Router)
- Language: TypeScript (`strict: true`)
- UI: React 18 + plain CSS (`app/globals.css`)
- DB/Auth: Supabase (`@supabase/supabase-js`, `@supabase/auth-helpers-nextjs`)
- External API integration: Spotify Web API (OAuth refresh token flow)
- Writing/rendering: `react-markdown` + `remark-gfm` for markdown and footnotes
- Infra tooling used locally: Supabase CLI (`supabase`) + PostgreSQL CLI (`psql`)

## 3) Directory map

```
app/
  layout.tsx               # Global shell (header/nav/main/footer) + metadata
  page.tsx                 # Primary illustrated desk with native navigation
  landing.css              # Minimal homepage still/entry/link styles
  desk/page.tsx            # Opt-in interactive desk
  globals.css              # Global styles and component utility classes
  experience/page.tsx      # Static experience timeline
  travel/page.tsx          # Public travel page: interactive 3D globe of geolocated photos
  travel/quality-lab/page.tsx # Side-by-side quality comparison page for travel images
  photography/page.tsx     # Public photography page: the gapless justified mosaic
  writings/page.tsx        # Minimal chronological title/date archive
  writings/writings.css    # Plain archive and article reading layout
  writings/[slug]/page.tsx # Single published post page
  admin/layout.tsx         # Owner auth, sign-in, and shared Studio navigation
  admin/page.tsx           # Writing index, back to drafts and published articles
  admin/photos/page.tsx    # Photo Studio for batch uploads and one record at a time
  admin/chess/page.tsx     # Current chess game and owner controls
  admin/PostEditorPage.tsx # Single-pane Markdown and editable Visual writer
  admin/new/page.tsx       # Dedicated route for creating new posts
  admin/[id]/page.tsx      # Dedicated route for editing existing posts
  api/spotify/live/route.ts # Spotify now-playing + listening history API proxy
  api/spotify/sync/route.ts # Cron-protected Spotify history sync endpoint for durable weekly artist tracking
  api/travel/route.ts      # GET list, POST upload batch, PATCH metadata, DELETE photo (editor-only)
  api/travel/prefetch/route.ts # Public top-travel manifest for background warmup
  api/travel/prewarm/route.ts # Cron-protected transformed-image prewarm endpoint
  api/photos/route.ts      # Legacy compatibility alias to /api/travel
  api/posts/route.ts       # GET all posts (editor-only), POST create post
  api/posts/[id]/route.ts  # GET one post + PATCH update post (editor-only)

components/
  SiteNav.tsx              # Main nav links
  ThemeToggle.tsx          # Client theme switcher (light/dark with localStorage persistence)
  SiteFooter.tsx           # Footer copyright + social links
  HomeActivity.tsx         # Mounts homepage activity pollers near the viewport
  desk/DeskHero.tsx        # /desk poster shell, capability/error gate, recovery links
  desk/DeskInteractive.tsx # Deferred panels, audio, live data, and 3D scene
  desk/BakedDeskScene.tsx  # Baked Three.js scene; static model + CDN lightmaps
  SpotifyNowPlaying.tsx    # Home-page Spotify ribbon panel polling /api/spotify/live
  DuolingoStreak.tsx       # Home-page Duolingo ribbon panel polling /api/duolingo/streak
  PhotoMosaic.tsx          # Client-side gapless mosaic (/photography) + click-to-view metadata modal
  TravelBackgroundWarmup.tsx # Intent-based warmup for the Photography link
  travel/TravelGlobeStage.tsx # Client wrapper: WebGL capability gate, place selection, gallery panel + lightbox
  travel/TravelGlobe.tsx   # react-three-fiber globe: land texture, photo/context markers, arcs, fly-to

content/
  places.json              # Gazetteer: places visited (name/region/country/lat/lng) — single source of truth
  places.ts                # Typed PLACES + findPlace(), imports places.json

lib/
  spotify.ts               # Spotify OAuth token refresh + data aggregation
  posts.ts                 # Supabase public-read helpers; request-deduplicated slug reads
  photo-url.ts             # Pure browser-safe storage/render URL construction
  photos.ts                # Shared photo catalog helper (storage objects + metadata, incl. geo fields)
  travelGlobe.ts           # Server: fetchGlobePlaces() — placed photos grouped by gazetteer place
  travel-image.ts          # Shared travel render URL + warmup constants/helpers
  requireEditor.ts         # Shared authorization check for API routes
  date.ts                  # Date formatting helper

scripts/
  geolocate/geolocate.py   # Local offline photo-geolocation batch (EXIF + StreetCLIP) -> writes geo cols
  geolocate/requirements.txt # Python deps for the geolocation batch (venv)

supabase/
  schema.sql               # Tables, trigger, indexes, RLS policies

middleware.ts              # Initializes Supabase auth session for /admin and /api

# Root config / infra files
.env                       # Local runtime secrets/config (ignored by git)
.env.example               # Minimal env template
.gitignore                 # Ignore rules incl. env + Supabase temp artifacts
package-lock.json          # NPM dependency lockfile
tsconfig.json              # TS config incl. @/* alias and Next plugin metadata
scripts/spotify-refresh-token.mjs # Local helper to generate Spotify refresh token
vercel.json                # Vercel cron schedules for Spotify history sync + travel image prewarm
```

## 4) Runtime architecture

### 4.1 App shell and layout

`app/layout.tsx` is the root layout and provides the following:

1. Loads Google fonts (`Inter`, `Newsreader`) and exposes them as CSS variables.
2. Disables `adjustFontFallback` for `Newsreader` to avoid noisy dev-time font override warnings in Next.js.
3. Defines base metadata, including the `%s | Jason Latz` title template used by inner routes.
4. Renders global chrome: header with site title + nav, main content container, and footer with social links.
5. Initializes the persisted light/dark theme during HTML parsing (a native inline script reading `localStorage.site-theme`, defaulting to light mode when no stored preference exists). The theme and active poster preload do not wait for the Next.js script runtime.
6. Adds Supabase host `preconnect` + `dns-prefetch` hints when `NEXT_PUBLIC_SUPABASE_URL` is configured to reduce connection setup cost before travel image requests.
7. Mounts `TravelBackgroundWarmup` for gallery-link hover/focus on Books and Experience. Its URL helper imports `lib/photo-url.ts`, avoiding the Supabase catalog client in the shared browser bundle.
8. Keeps designed `not-found.tsx` and `error.tsx` recovery states inside the same shell instead of exposing framework-default dead ends.

This means every route is rendered inside the same visual shell by default.

### 4.2 Public pages

- `/` (`app/page.tsx`, `app/landing.css`): overhead Blender desk with direct page links below the artwork. A compact name and navigation row sits immediately below the art, ahead of selected writing on portrait layouts. `components/HomeDeskControls.tsx` overlays native links and the lamp switch on bounds exported by Blender. The three prints, turntable, and chessboard open native dialogs in place. `components/HomeDeskPanel.tsx` serves width-only q92 previews of the prints at 640 or 1280 pixels. Each preview links to its full-resolution public original and falls back to that original if the transform fails. A single chess poller updates both the pieces on the still and the dialog. The move list and previous/next controls replay recorded positions. The illustrated record, turntable dialog and activity ribbon share one live Spotify poller from `components/HomeListening.tsx`. The homepage starts it after hydration. Only a successful response reporting active playback animates the record; cached history and failed refreshes leave it still. Home never initializes WebGL, lightmaps, or the desk model.
- The three essay links and dates are real HTML. In the landscape framing they sit on the rendered paper. Portrait and tablet framings show them under the art . The slugs live in `selectedSlugs`; newest published articles fill blank slots, and the archive link handles empty data. The footer links to Studio.
- Clicking the books opens the server-rendered list at `/books`, sourced from named entries in `content/books.ts`. `components/HomeActivity.tsx` mounts Spotify and Duolingo in the activity ribbon when it is within 100 px of the viewport.
- `/desk` (`app/desk/page.tsx`): the legacy direct-link 3D room, excluded from search indexing (`DeskHero` → `DeskInteractive` → `BakedDeskScene`). The default model remains `/desk-static-f5fbb9104223.glb`; immutable lightmaps remain on Supabase `bake/v1`. `NEXT_PUBLIC_BAKE_CDN_URL` overrides model/lightmap sources for local bake work. `/desk?focus=records|work|notes|chess` opens a panel; `/desk?baked=0` retains the procedural scene. `next.config.js` redirects legacy `/?focus=…` and `/?baked=0|1` requests with HTTP 307 while keeping ordinary `/` static. The bookshelf and legacy reading focus URLs lead to `/books`; the scratch pad remains the existing moderated guestbook.
- `/experience` uses `content/experience.ts` for the overview, education and professional history and `content/projects.ts` for the selected project descriptions. The homepage links to `/experience#health-harness` and `/experience#experiments`. The legacy desk work panel uses the same overview and project list. All public health project descriptions are static. The site does not access a personal health database.
- `/travel` (`app/travel/page.tsx`): server-rendered route that fetches `public.photos` grouped by their estimated place (`lib/travelGlobe.ts`) and hydrates the interactive 3D globe (`components/travel/TravelGlobeStage` → `TravelGlobe`, react-three-fiber). Each place with photos is a glowing pin; clicking one flies the globe to it and opens a gallery panel (thumbnails → lightbox) showing the photos shot there,. Photo-level attribution distinguishes GPS, manual, geocoded and image-estimated locations. `?place=<name>` deep-links a selection. The server-rendered place directory provides keyboard and no-JavaScript access to every placed photograph without fetching directory thumbnails. See §4.7 for how photos get placed.
- `/travel/quality-lab` (`app/travel/quality-lab/page.tsx`): visual tuning route that renders the same sampled photos side-by-side as `Preferred (q92)`, `Fallback (q90)`, and `Original` to compare sharpness versus payload strategy.
- `/photography` (`app/photography/page.tsx`): the gapless justified mosaic (`PhotoMosaic`) built from storage images plus metadata from `public.photos`; renders an initial top batch, appends more as the user scrolls, uses justified row packing (not fixed columns) so photos rewrap for best fit, and serves width-only transformed tiles at roughly `q92` so aspect ratio is preserved without crop. Clicking a tile opens a lightbox with location/description/song metadata.
- `/writings` (`app/writings/page.tsx`, `app/writings/writings.css`): minimal server-rendered archive with a plain "Writings" title and one chronological title/date list, newest first. There is no notebook artwork, feature card, decorative numbering, sidebar, or themed tagline. The title renders outside the archive's Suspense boundary; the archive is linked from the homepage navigation.
- `/writings/[slug]` (`app/writings/[slug]/page.tsx`): article layout with "All writings" navigation, the publication date, and estimated reading time at 225 words per minute. `lib/writingMarkdown.ts` adds unique fragment IDs to top-level Markdown headings during the same server-rendered Markdown pass that renders the article. At widths of 68rem and up, headings appear in a sticky table of contents on the left. Narrower layouts use a native "On this page" disclosure below the date. Articles without headings use the centered reading column. Section links work without JavaScript. The route returns `notFound()` if missing, and `fetchPostBySlug` uses React `cache` so metadata and the article share one Supabase query per server render.

`/` and both writings routes set `export const revalidate = 60`; `/travel` sets `revalidate = 3600` (newly geolocated photos appear within the hour without a redeploy). Page data is ISR-cached accordingly.

On Books and Experience, hovering or focusing a Photography link for 250 ms warms up to two q92 previews using `GET /api/travel/prefetch`. Slow connections and Save-Data skip this work. Reading a page by itself downloads no speculative gallery images.

Studio Focus mode in `app/admin/PostEditorPage.tsx` keeps the current editor instance, save status and publishing controls visible. Published essays end with a chronological continuation from `lib/posts.ts`. The unlisted summer writing board reads entries on the server through `lib/summerBlogServer.ts` and displays its existing weeks and links before hydration.

The physical turntable in both 3D scene variants lowers its tonearm and spins at 33⅓ rpm when Spotify reports an actively playing track or a visitor starts a preview. It coasts to rest when both stop. A cream mark on the paper label makes rotation legible with plain artwork. Selecting a history track loads the preview controls. Only **Play preview** starts visitor audio, and **Stop preview** ends it. The desk HUD offers **Browse tracks** when the displayed song has no playable preview.

The listening panel shared by home and desk draws a vinyl disc with the selected track's cover as its label. Live playback of that track or an active preview turns the disc. Reduced-motion visitors see a still record.

The photo catalog uses nullable positive `photos.pixel_width` and `pixel_height` from `supabase/schema.sql`. On upload, `app/api/travel/route.ts` measures image headers with `image-size` and applies EXIF orientation. Unsupported formats still upload. The mosaic chooses image URLs after measuring the viewport and packs rows using the stored proportions. Older uploads without dimensions use measured image loads. A native dialog supports next/previous, arrow keys, Escape and focus restoration. With JavaScript off, all original photos remain linked. The November 30 backfill verified positive dimensions on 33/33 rows through an anonymous PostgREST read. All 33 have descriptions, including the original owner caption.

For confirmed live tracks, the label displays the current album cover through the existing allowlisted `/api/image-proxy` route. A missing, loading or failed cover falls back to the original ink. Reduced-motion visitors see the current cover without rotation.

The fallback illustrated record in `components/HomeVinyl.tsx` and `components/home-vinyl.css` turns at 33⅓ rpm. Only the printed ink moves. A stationary patch fills the original lettering with the surrounding lit paper, leaving the groove reflection, spindle and its shadow in the still. `public/home-vinyl-ink-v1.webp` contains paired paper and ink tiles for each framing and theme. To regenerate it after changing the stills, run `python3 scripts/bake/home_vinyl_ink.py` from the repo root with Pillow and NumPy installed. Align the crop centers with the CSS before publishing. Reduced motion uses the unmodified still when no current cover is available.

#### Static homepage still

- The versioned filenames are `public/home-desk-{desktop,tablet,mobile}-{light,dark}-v4.webp`. Desktop is 1760 × 1100, tablet 1120 × 1120, and mobile 780 × 1300. CSS and the preload in `app/layout.tsx` share the viewport aspect-ratio breakpoints of 4:3 and 4:5. Only one image is required on cold load. `next.config.js` serves these assets with a one-year immutable cache policy.
- The still includes the empty wooden chessboard. The live pieces and last move overlay use the projected chessGrid bounds. `scripts/bake/render_home.py` projects object bounds into image percentages with `--hotspots`; `app/desk-hotspots.json` stores the positions for CSS, including lamp and turntable shifts in dark mode. Art and click targets share one top-aligned crop. See [the Blender runbook](docs/BAKING.md#11-homepage-desk-stills) when changing camera or props.
- Check the cold request count and click the lamp, turntable, chessboard, all three prints, and navigation in each framing. Verify keyboard opening, Escape, and focus restoration. Keep the optional 3D route out of home startup.

#### Desk startup and model delivery

- `components/desk/DeskHero.tsx` is mounted only on `/desk`. After two animation frames it checks WebGL/reduced motion, starts low-priority asset preloads, and mounts the dynamically imported `DeskInteractive.tsx`. Reduced-motion/no-WebGL visits keep the still and direct writing/home links. While the scene prepares, a plain loading dock has a writing link; after 12 seconds its message acknowledges the delay. A local scene error boundary preserves the poster/navigation and offers retry if the interactive tree throws. No-JS visits get a still and writing link. `app/layout.tsx` preloads only the active theme and viewport's WebP on home; on `/desk`, it selects landscape/portrait JPEG posters by orientation.
- `lib/desk-assets.ts` is the shared model URL and active-theme lightmap manifest (13 named units). Low-priority CORS preloads download the model and maps alongside scene code; the model no longer has to parse before map requests start. Re-check the manifest against named non-emissive materials when changing the bake.
- `public/desk-static-f5fbb9104223.glb` removes baked duplicates of the four live overlays (MacBook, chessboard, turntable, notepad) and exported lights. The source was [the public slim bake](https://qllalbklzxtsvqzszigo.supabase.co/storage/v1/object/public/bake/v1/desk-window-uv1-slim82.glb), SHA-256 `947b8036797d25fe10e0c10e812d9c4ff0916afa4e648e80d7952cbd268ea531`: 6,363,900 bytes, 261 meshes, 188 materials, 85 textures. The static-only model is 3,125,024 bytes, 142 meshes, 130 materials, 71 textures. No visible geometry or texture quality was reduced; baked contact shadows remain in the lightmaps.
- `scripts/bake/prune_live_overlays.mjs <source.glb> <output.glb>` regenerates the static-only model, preserving `TEXCOORD_1`, object tags, texture bytes, and placements. It requires `meshoptimizer@0.18.1`; never silently switch encoders. `scripts/bake/verify_static_glb.mjs <source.glb> <output.glb>` uses the production Three.js decoder and verifies visible vertex attributes, oriented triangle topology, placement matrices, and texture hashes. Re-encoding can rotate triangle indices or narrow their integer type without changing geometry.
- Regeneration example: `node scripts/bake/prune_live_overlays.mjs /path/to/desk-window-uv1-slim82.glb public/desk-static-next.glb`, then `node scripts/bake/verify_static_glb.mjs /path/to/desk-window-uv1-slim82.glb public/desk-static-next.glb`. Name the final asset with the first 12 hex digits of its SHA-256 and update `BAKED_GLB_URL` in `lib/desk-assets.ts`; do not overwrite an immutable URL. `next.config.js` serves `/desk-static-:hash.glb` with `public, max-age=31536000, immutable`. Commit the resulting asset (the ignored `public/_bake` tree is not delivered by Git deployments).
- `BakedDeskScene.tsx` mounts the four live objects across separate tasks. Its canvas begins with `frameloop="never"`: rendering an opacity-zero canvas still forces synchronous first-draw shader compilation. Once the model, all overlays, and active maps are ready, `compileAsync` prepares the graph before the render loop starts. Readiness is stored in the Canvas owner's React state and changes its declared `frameloop` prop to `"always"`; an imperative `setFrameloop` with a still-declared `"never"` prop is reset by Canvas reconfiguration after a parent render, freezing dragging and animation. Three drawn frames reveal the scene; the existing 8-second post-parse backstop remains. Older override models have hidden duplicates removed from the scene graph, since `compileAsync` traverses invisible meshes too.
- Both desk scenes start directly at their resting/focused camera view instead of flying in from `CAMERA.start`; orbit controls are immediately enabled at rest. Focus-view flights remain 1.05 seconds. The prepared canvas fades in over 0.35 seconds. `SiteNav.tsx` uses a native desk anchor and suppresses automatic prefetch for travel, photography, and admin. `app/loading.tsx` keeps the shared header available while server-backed routes load.
- Production builds must be able to reach Supabase while prerendering. The content helpers can log a fetch/DNS error and generate empty fallback pages even when `next build` exits successfully; verify actual content and rerun with authorized network access if the build was sandbox-blocked. Interaction verification must include dragging after the reveal and after a theme-driven parent render.
- October 5 static-entry verification: `npm run dev -- --hostname 127.0.0.1 --port 3100`, `npm run build`, TypeScript/build lint, and all 34 existing tests passed. Real post titles were verified in `.next/server/app/index.html` and `.next/server/app/writings.html`; no Supabase fetch failures occurred during the network-enabled build. Home, desk, writings, travel, photography, and admin returned HTTP 200; legacy focus/bake URLs returned 307 to `/desk`.
- A temporary localhost diagnostics proxy against `npm run start -- --hostname 127.0.0.1 --port 3101` measured the final production home at approximately 153 ms for header/content discovery and 180 ms for first contentful paint, zero desk model/lightmap requests, zero long tasks, zero layout shift, and a maximum sampled event-loop delay of 3.9 ms during a 15-second desktop visit. These are local observations, not production latency guarantees. The former global Supabase chunk (172,222 uncompressed bytes) disappeared from home requests after extracting `lib/photo-url.ts`; the build's initial JS estimates for `/photography` and `/travel` dropped from 144/145 kB to 90.8/91.6 kB. Native entry anchors kept the desk off speculative navigation downloads.
- Browser verification covered light/dark home and notebook layouts, 390 px phone layouts without horizontal overflow, article text/footnotes and back links, writings → bookshelf → writings, and navigation away while the model response was artificially delayed eight seconds. Desk dragging worked after scene readiness and after a theme change. The remaining rendering/asset investigations and the observed local Spotify refresh-token failure (HTTP 400 upstream, handled by the existing fallback) are tracked in `docs/PLAN.md`.
- October 5 minimalism revision: removed the archive's notebook artwork/featured card/sidebar, removed article paper borders/shadows, and replaced themed writing labels with plain wording. TypeScript and the network-enabled production build passed with real post titles in generated HTML. Dev routes `/`, `/writings`, `/travel`, and `/admin` returned 200. Browser checks covered light/dark layouts, 390 px archive/article/home views, Space navigation into `/desk`, Space on the theme control without desk navigation, and ordinary Space scrolling after the entry moved offscreen. The archive had no horizontal overflow at 390 px.
- Earlier automatic-homepage verification: the static-model invariant verifier passed against the downloaded source, with production build, TypeScript checks, and 34 existing tests passing. That version's cold local run measured header at 113 ms, first contentful paint at 112 ms, scene reveal at 2,261 ms, and a maximum sampled event-loop stall of 554 ms. These historical measurements describe the automatic desk startup, not the current static home. Light/dark scenes, the Work panel, delayed-load navigation, and immutable model delivery were checked before moving the scene to `/desk`.

### 4.3 Home activity ribbon (Spotify + Duolingo)

The home turntable dialog and `/desk` use the same `useRecordPreview` hook and
`RecordsPanel`. When Spotify is idle, the player can cue the latest stored play
regardless of age. The ribbon explicitly labels it Last played. The interactive
desk's live HUD still drops stale headlines. The record panel also offers the
last ten plays as choices and a direct link to each track on Spotify.

`/api/audio/preview` searches the Apple catalog for the selected track, requires a
matching song and Spotify-listed artist, and can match a remaster of the same
song. A miss is shown in the panel and visitors can choose another track.
`/api/audio/stream` sends a byte range to the Apple CDN for media probing and
seeking. Playback begins on the click rather than after the needle animation.

The home page includes `components/SpotifyNowPlaying.tsx` and `components/DuolingoStreak.tsx` (both client components) inside one shared horizontal `activity-ribbon` container. Each component is rendered as a `<details>` panel:

- closed panel = compact one-line summary with a caret indicator (no "Details" text)
- expanded panel = full detail card content
- panel expansion is independent, so opening one panel does not reserve dropdown height for the other panel

The shared homepage listening provider polls `/api/spotify/live` every 45 seconds while the page is visible, pauses that loop for hidden tabs, and fetches immediately when the tab becomes visible again. It renders:

1. Spotify-branded label icon in the card header
2. Current track summary in the ribbon row, with marquee-style horizontal scroll when text is long
3. Album art thumbnail for the current track (or latest recently played track when idle)
4. Same-day listening metrics (play count, minutes listened, unique artists)
5. Most recent playlist context resolved from active playback or recent playback history (no static library fallback)
6. A nested "Last 10 listened" dropdown inside the expanded panel (album art, track name, artists)
7. A second nested "Top 5 artists this week" dropdown with listen counts
8. Last successful fetch timestamp and resilient stale-data messaging on errors

Artwork is mounted when the corresponding detail is opened. A closed ribbon can show the live text summary without requesting album covers or artist images.

`app/api/spotify/live/route.ts` is server-side and uses `lib/spotify.ts` (read path
only — the history WRITE path is the sync below, deliberately kept separate):

1. Refresh an access token with `SPOTIFY_REFRESH_TOKEN`
2. Make ONE live upstream call — `/me/player/currently-playing` — wrapped fail-soft
   (a 429 or blip yields `nowPlaying: null`, not a dead payload)
3. Read the rolling last 24 hours and calendar-day metrics (in `SPOTIFY_TIMEZONE`, default `America/Chicago`), the last 10
   tracks, and weekly top artists from the `public.spotify_recent_tracks` store
   (`public.spotify_top_artists_last_days(...)` for the artist rollup) — NOT from a live
   `recently-played` page
4. Resolve recent-playlist metadata from the active playback context (`/playlists/:id`)
5. Opportunistically kick `maybeSyncHistory()` — throttled to ≤1 sync per 3 min and
   failure-swallowing, so a visit refreshes the store without syncing per-poll
6. Serve the assembled payload from a ~10s in-module micro-cache (in-flight de-duped)
   so concurrent polls collapse to a single upstream build

When `SUPABASE_SERVICE_ROLE_KEY` is absent the route degrades to the old best-effort
path: one live `recently-played` page drives "today"/recent/top-artists. `spotifyRequest`
honors Spotify 429 `Retry-After` with bounded backoff (≤8s, 2 tries).

`app/api/spotify/sync/route.ts` is a cron-only endpoint protected by `CRON_SECRET`. On the current Vercel Hobby plan it runs once daily via `vercel.json` (`0 12 * * *`, which Vercel interprets in UTC) and:

1. Calls Spotify's recent-playback endpoint server-side
2. Pages backward through recent-play history until it overlaps the newest stored play (or, on first bootstrap, until roughly the last 8 days are covered)
3. Persists any newly discovered recent tracks into `public.spotify_recent_tracks`
4. Keeps weekly artist history accumulating even when no browser has the home page open

This scheduled sync is the Hobby-plan backstop for the durable history. `/api/spotify/live` also kicks the same sync opportunistically, but throttled (`maybeSyncHistory`, ≤1 per 3 min) and off the response's critical path — so visiting the site still pulls in newer plays before the next daily cron, WITHOUT the old per-poll sync that was rate-limiting Spotify (see docs/CONTEXT.md 2026-06-13).

`DuolingoStreak.tsx` polls `/api/duolingo/streak` every 60 seconds while the page is visible, then refreshes immediately when the tab becomes visible again. It renders:

1. Compact streak summary in the ribbon row
2. Profile link, streak count, and status details in the expanded panel
3. Last-known cached data and retry messaging when the API is temporarily unavailable

Response caching is disabled (`Cache-Control: no-store`) on the Spotify route; freshness is instead bounded by a ~10s server-side micro-cache inside `lib/spotify.ts` (per warm instance). Both client pollers guard against transient non-JSON route responses (for example, dev-time HTML error pages), pause background polling when the tab is hidden, and fall back to status-based retry messaging instead of JSON parse errors.

### 4.4 Studio

Open **Studio** from the footer or visit `/admin`. The shared `app/admin/layout.tsx` verifies the Supabase user and editor profile on the server and marks the subtree `noindex`. It displays a single sign-in form when logged out and redirects signed-in non-owners to `/writings`. The form uses a server action in `app/admin/signIn.ts` to POST credentials, set the auth cookie, and return to the requested Studio route. Supabase Auth and the existing owner account are used.

- `/admin` lists drafts separately from published articles. **New draft** creates a private post and opens `/admin/[id]`. A chess-turn reminder links to the chess page.
- `/admin/photos` loads the photo catalog and provides a file picker for multiple uploads. Select a thumbnail to edit its location, description, song, or globe pin. The photo API uses the same bucket and metadata tables as the public gallery.
- `/admin/chess` loads the current game and owner controls. It uses the existing game and play endpoints.
- `/admin/new` remains available as a direct compose route. Use the draft-first path for autosave and edit recovery.
- `StudioNavigation.tsx` provides the section links and a shared sign-out. Each section owns its own editing and data loading.

### 4.5 Travel globe geolocation pipeline

The `/travel` globe plots each photo at an **estimated capture location**. Locations are produced by a local,
offline, no-API-key pipeline and cached on `public.photos` (§5.1); the site never runs ML at request time.

- **Gazetteer — `content/places.json` (+ `content/places.ts`)**: the single source of truth for the places
  Jason has visited (name, region, country, lat/lng). Imported by the globe (typed `PLACES`) AND read by the
  Python batch. It is both the globe's context markers and the candidate set the estimator snaps to.
- **Batch — `scripts/geolocate/geolocate.py`** (venv; `requirements.txt`; Python 3.11/3.12 recommended):
  for every photo in the `photos` bucket it (1) uses EXIF GPS if present (`geo_source = 'exif'`), else
  (2) runs an open-source CLIP geolocation model (`geolocal/StreetCLIP`, falls back to
  `openai/clip-vit-large-patch14`) zero-shot against the gazetteer place prompts and picks the best match
  (`geo_source = 'ai'`, with a softmax confidence). Writes `latitude, longitude, geo_place, geo_region,
  geo_country, geo_confidence, geo_source, geo_estimated_at` via the service role. Idempotent; supports
  `--dry-run`, `--only-missing`, `--report PATH`. Re-run it after uploading new photos.
- **Read path — `lib/travelGlobe.ts`**: server-only `fetchGlobePlaces()` selects placed photos, groups them by
  `geo_place` onto the gazetteer, and returns `GlobePlace[]` (places with photos first). Consumed by
  `app/travel/page.tsx`.
- **Correcting a placement**: use the admin Globe-location picker (§4.4.12), or re-run the batch. Manual picks
  (`geo_source = 'manual'`) are authoritative and are not overwritten by an `--only-missing` batch run.

## 5) Data layer and Supabase model

### 5.1 Tables (`supabase/schema.sql`)

#### `public.profiles`
- `id` (UUID, PK, references `auth.users`)
- `full_name` (text)
- `is_editor` (boolean, default false)
- `created_at`

Purpose: maps authenticated users to role metadata; `is_editor` gates admin actions.

#### `public.posts`
- `id` (UUID PK)
- `title` (required)
- `slug` (required, unique)
- `excerpt` (optional)
- `content` (optional, markdown text; legacy HTML still rendered as fallback)
- `published` (boolean, default false)
- `published_at` (nullable timestamp)
- `created_at`, `updated_at`

Index: `posts_published_at_idx` on `published_at DESC` for archive ordering.

Trigger: `set_updated_at` updates `updated_at` automatically before updates.

#### `public.photos`
- `id` (UUID PK)
- `storage_path` (required, unique; maps to object key in Storage bucket `photos`)
- `location` (optional)
- `description` (optional)
- `song_title` (optional)
- `song_url` (optional Spotify link)
- Travel-globe estimated location (all optional; see §4.7): `latitude`, `longitude` (decimal degrees),
  `geo_place` (gazetteer place name from `content/places.json`), `geo_region`, `geo_country`,
  `geo_confidence` (0..1), `geo_source` (`exif` | `geocode` | `ai` | `manual`, `check` constraint
  `photos_geo_source_check`), `geo_estimated_at`
- `created_at`, `updated_at`

Indexes: `photos_created_at_idx` on `created_at DESC`; partial `photos_latitude_longitude_idx` on
`(latitude, longitude)` where both are non-null (the placed photos that feed the globe).

Trigger: `set_updated_at` updates `updated_at` automatically before updates.

#### `public.spotify_recent_tracks`
- `played_at` (timestamp with time zone, part of PK)
- `track_id` (text, part of PK)
- `track_name` (required)
- `artists` (JSONB array of `{ id, name, url }`)
- `album_name` (optional)
- `album_image_url` (optional)
- `track_url` (optional)
- `created_at`

Indexes:
- `spotify_recent_tracks_played_at_idx` on `played_at DESC` for weekly aggregations and retention pruning.

Purpose:
- Stores deduplicated recent Spotify plays for exact time-window aggregations (for example weekly top artists).

SQL helper:
- `public.spotify_top_artists_last_days(window_days, max_results)` returns ranked artist counts from `spotify_recent_tracks` for server-side weekly summaries.

### 5.2 Storage bucket (`storage.buckets` and `storage.objects`)

The schema also manages a public Supabase Storage bucket:

- Bucket: `photos`
- Public object reads enabled
- File size limit: `25MB`
- Allowed MIME types:
  - `image/jpeg`
  - `image/png`
  - `image/webp`
  - `image/gif`
  - `image/avif`
  - `image/heic`
  - `image/heif`

Storage object policies for bucket `photos`:

- public can `select` photo objects
- editors can `insert`, `update`, and `delete` photo objects
- editor checks use the same `public.profiles.is_editor = true` gate as post APIs

### 5.3 Row-Level Security

RLS is enabled on all app tables and storage objects.

Policies:

- Profiles:
  - owner can `select` own profile row
  - owner can `insert`/`update` own row, but `is_editor = true` is allowed only when JWT email is `jasonlatz0@gmail.com` (via `public.can_self_assign_editor()`)
- Posts:
  - anyone can `select` rows where `published = true`
  - editor users can perform all operations (`for all`) if their profile has `is_editor = true`
- Photos metadata (`public.photos`):
  - anyone can `select` metadata rows
  - editor users can perform all operations (`for all`)
- Spotify history (`public.spotify_recent_tracks`):
  - no public policies; table is used by server-side service-role operations only
- Storage (`storage.objects`, bucket = `photos`):
  - anyone can `select` objects in `photos`
  - editor users can `insert`/`update`/`delete` objects in `photos`

This is the core safety model: the app uses the Supabase **anon key**, but RLS enforces permissions.

## 6) Auth and authorization flow

### 6.1 Middleware (`middleware.ts`)

Middleware runs for:

- `/admin/:path*`
- `/api/:path*`

It initializes `createMiddlewareClient` and calls `supabase.auth.getSession()`.
This keeps auth cookies/session synchronized for route handlers and client auth helpers.

### 6.2 API guard (`lib/requireEditor.ts`)

Each write-capable/admin API route calls `requireEditor(supabase)`:

1. `supabase.auth.getUser()` validates the logged-in user
2. Requires the owner email (`jasonlatz0@gmail.com`, case-insensitive)
3. Fetches the profile by user ID and requires `profile.is_editor === true`
4. Returns structured result:
  - allowed
  - or `{ status: 401/403, message }`

This is an app-level guard layered on top of RLS.

## 7) API route behavior

### `GET /api/spotify/live` (`app/api/spotify/live/route.ts`)

- Requires env vars:
  - `SPOTIFY_CLIENT_ID`
  - `SPOTIFY_CLIENT_SECRET`
  - `SPOTIFY_REFRESH_TOKEN`
- Returns `503` if required Spotify env keys are missing
- On success returns:
  - `fetchedAt`
  - `isPlaying`
  - `nowPlaying` (track metadata or `null`)
  - `last24Hours` (the rolling window displayed in the ribbon and turntable)
  - `today` (calendar-day stats retained for older clients)
  - `recentPlaylist` (playlist from active playback context or latest recent-playback context; otherwise `null`)
  - `recentTracks` (up to 10 most recently played tracks with album art, track, and artist list)
  - `topArtistsThisWeek` (up to 5 artists ranked by play count in the last 7 days)
- `today` / `recentTracks` / `topArtistsThisWeek` are read from `public.spotify_recent_tracks`; only `nowPlaying` is a live upstream call (fail-soft). Payload is served from a ~10s in-module micro-cache.
- Route is forced dynamic (`dynamic = "force-dynamic"`, `revalidate = 0`) and responds with `Cache-Control: no-store`
- now-playing failures degrade gracefully (`nowPlaying: null`); a `502` only occurs if assembly itself throws (e.g. token refresh fails)
- If `SUPABASE_SERVICE_ROLE_KEY` is unavailable, the widget falls back to `/me/player/recently-played` window data (best-effort only)

### `GET /api/spotify/sync` (`app/api/spotify/sync/route.ts`)

- Cron-target endpoint for Spotify history ingestion
- Requires `Authorization: Bearer <CRON_SECRET>`
- Requires:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `SPOTIFY_CLIENT_ID`
  - `SPOTIFY_CLIENT_SECRET`
  - `SPOTIFY_REFRESH_TOKEN`
- Fetches the most recent Spotify page, then pages backward until it reaches stored-history overlap or the initial bootstrap cutoff
- Upserts only new rows into `public.spotify_recent_tracks`
- Returns:
  - `generatedAt`
  - `durationMs`
  - `fetchedCount` (items fetched across all Spotify pages)
  - `storedCount` (new rows persisted from that run)
  - `newestPlayedAt`, `oldestPlayedAt`
  - `pageCount`
- Returns:
  - `401` for missing/invalid bearer token
  - `500` if `CRON_SECRET` is not configured
  - `503` if required Spotify/Supabase env vars are missing

### `GET /api/posts` (`app/api/posts/route.ts`)

- Requires editor role
- Returns all posts (draft + published), newest by `created_at`
- Used by admin list view

### `POST /api/posts` (`app/api/posts/route.ts`)

- Requires editor role
- Validates `title` and `slug`
- Requires slug format: lowercase letters, numbers, and single hyphens (`^[a-z0-9]+(?:-[a-z0-9]+)*$`)
- Inserts post with provided fields
- Sets `published_at` to now if `published === true`, else `null`
- Revalidates `/`, `/writings`, and `/writings/[slug]` after a successful save so public pages refresh immediately after publishing
- Returns:
  - `400` for invalid JSON, missing required fields, or invalid slug format
  - `409` when slug uniqueness is violated or the supplied revision is stale
  - `500` for unexpected database/server errors

### `GET /api/posts/:id` (`app/api/posts/[id]/route.ts`)

- Requires editor role
- Returns one post (draft or published) for the editor workspace
- Used by `/admin/[id]` editor route
- Returns:
  - `404` if the target post id does not exist
  - `500` for unexpected database/server errors

### `PATCH /api/posts/:id` (`app/api/posts/[id]/route.ts`)

- Requires editor role
- Same validation as POST
- Sets `published_at` on first publication and preserves it across edits, unpublish, and republish
- Accepts optional `expectedUpdatedAt` (the last-read timestamp or `null`). Studio sends it on every update. A conditional write checks the same version and returns `409` if it changed
- Looks up the existing slug first so both the old and new `/writings/[slug]` paths can be revalidated after slug edits
- Revalidates `/` and `/writings` after a successful update so publish/unpublish state is reflected without waiting for ISR drift
- Returns:
  - `400` for invalid JSON, missing required fields, or invalid slug format
  - `404` if the target post id does not exist
  - `409` when slug uniqueness is violated or the supplied revision is stale
  - `500` for unexpected database/server errors

### `GET /api/travel` (`app/api/travel/route.ts`)

- Requires editor role (`requireEditor`)
- Returns photo catalog for admin metadata editing:
  - storage object path/url
  - metadata from `public.photos` (location, description, song title/url)
- Used by `/admin` to render editable metadata cards

### `POST /api/travel` (`app/api/travel/route.ts`)

- Requires editor role (`requireEditor`)
- Expects `multipart/form-data` with one or more `files` entries
- Supports multiple images per request (up to 40 files)
- Validates each file:
  - type must start with `image/`
  - size must be `<= 25MB`
- Uploads accepted files to Supabase Storage bucket `photos`
  - object path format: `{timestamp}-{index}-{uuid}-{normalized-name}.{ext}`
  - cache header: `cacheControl = "31536000"`
- Creates/upserts matching metadata rows in `public.photos` using `storage_path`
- Returns per-batch summary:
  - `uploaded[]` with each uploaded `path` and public `url`
  - `uploadedCount`
  - `failedCount`
  - `failed[]` with file-level reasons

### `PATCH /api/travel` (`app/api/travel/route.ts`)

- Requires editor role (`requireEditor`)
- Expects JSON payload with:
  - `storagePath` (required)
  - `location` (optional)
  - `description` (optional)
  - `songTitle` (optional)
  - `songUrl` (optional, validated as `https://open.spotify.com/...` or `https://spotify.link/...`)
- Upserts metadata into `public.photos` by `storage_path`
- Returns updated metadata row + public storage URL

### `DELETE /api/travel` (`app/api/travel/route.ts`)

- Requires editor role (`requireEditor`)
- Expects JSON payload with:
  - `storagePath` (required)
- Deletes object from Supabase Storage bucket `photos`
- Deletes matching metadata row from `public.photos`
- Returns deletion status payload with deleted path

### `GET /api/travel/prefetch` (`app/api/travel/prefetch/route.ts`)

- Public endpoint (no editor auth required)
- Returns lightweight travel manifest for cross-page background warmup:
  - `generatedAt`
  - top 12 photos (`path`, `url`)
- Reads only the top 12 storage objects through `fetchRecentPublicPhotoUrls(12)` instead of loading the full `/travel` metadata catalog first
- Uses response caching headers:
  - `Cache-Control: public, s-maxage=300, stale-while-revalidate=3600`

### `GET /api/travel/prewarm` (`app/api/travel/prewarm/route.ts`)

- Cron-target endpoint for transformed travel image warmup
- On the current Vercel Hobby plan, `vercel.json` runs it once daily at `12:30 UTC` (`30 12 * * *`)
- Requires `Authorization: Bearer <CRON_SECRET>`
- Loads top 24 photos and warms light high-impact widths (`960`, `1248`, `1600`)
- Uses the same limited path/url helper as `/api/travel/prefetch`, so cron warmup does not join `public.photos` metadata rows it never reads
- Uses concurrency-limited fetch fan-out to transformed Supabase render URLs
- Returns:
  - `generatedAt`
  - `durationMs`
  - `photoCount`, `widthCount`, `widths`
  - `attempted`, `success`, `failed`
- Returns:
  - `401` for missing/invalid bearer token
  - `500` if `CRON_SECRET` is not configured

Compatibility note:

- `app/api/photos/route.ts` re-exports handlers from `app/api/travel/route.ts` so existing clients that still call `/api/photos` continue to work while `/api/travel` is the canonical endpoint.

Important current behavior:

- If an already-published post is edited while still published, `published_at` is reset to “now”.
- Photo delete calls remove both storage object and metadata row for the selected `storagePath`.
- API validates slug shape server-side but does not normalize malformed values into a canonical slug.

## 8) Public data-fetching helpers (`lib/posts.ts`, `lib/photos.ts`, `lib/travel-image.ts`)

`lib/posts.ts` creates a Supabase client from:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

The helper reuses one public Supabase client instance per server runtime so repeated public post reads do not rebuild the same client object.

Functions:

- `fetchPublishedPosts()`:
  - returns only published records
  - excludes full `content` for list efficiency
  - ordered by `published_at DESC`
- `fetchLatestPublishedPost()`:
  - returns only the newest published row for the home-page card
  - avoids loading the full archive when `/` only needs one post summary
- `fetchPostBySlug(slug)`:
  - returns one published post including full body content
  - body is rendered as markdown by default (`react-markdown` + `remark-gfm`)
  - if body looks like legacy HTML, route falls back to direct HTML render

If env vars are missing, helpers safely return empty/null data rather than throwing.

`lib/photos.ts` creates a Supabase client from the same public env vars and provides:

- `listPhotoCatalog(supabase, baseUrl)`:
  - lists objects in Storage bucket `photos`
  - fetches matching metadata rows from `public.photos` by `storage_path`
  - merges both into one ordered catalog with public URL + metadata fields
- `listRecentPublicPhotoUrls(supabase, baseUrl, limit)`:
  - lists only the newest `limit` storage objects
  - builds lightweight `{ path, url }` entries without fetching metadata rows
  - used by warmup-only routes that care about transformed image URLs, not captions or modal metadata
- `fetchPublicPhotos()`:
  - wraps `listPhotoCatalog(...)` using public env credentials for server components
  - returns data used by the public `/travel` route and `PhotoMosaic`
- `fetchRecentPublicPhotoUrls(limit)`:
  - cached server helper for `/api/travel/prefetch` and `/api/travel/prewarm`
  - keeps background image warmup cost proportional to the warmed subset instead of the full travel catalog

`lib/travel-image.ts` centralizes travel image delivery/warmup behavior:

- canonical transformed delivery quality (`q92`)
- transformed request width normalization and quantization (`320..2200`, step `96`)
- shared warmup width sets:
  - deep upload warm (`UPLOAD_WARM_WIDTHS`)
  - cron warm (`CRON_WARM_WIDTHS = 960, 1248, 1600`)
- helpers to build transformed travel URLs from display width or explicit request width
- `buildPublicRenderUrl(originalUrl, { width, quality })`:
  - converts a public object URL into a Supabase image render URL
  - uses width + `resize=contain` + quality params so displayed tiles keep original capture proportions without crop/distortion

## 9) Studio editing workflows

### Writing

- `WritingStudio.tsx` uses `GET /api/posts` for its list and `POST /api/posts` to create a draft. Return to this list with **All writing**.
- `PostEditorPage.tsx` puts the title and body first. **Post settings** holds the permalink and excerpt. A draft with a generated placeholder slug derives its URL from the title until the permalink is edited explicitly.
- **Markdown** is the source. The writer shares a compact toolbar across Markdown and Visual with the same bold, italic, heading, link, list, quote, and code controls. Footnote insertion is in the Markdown toolbar’s overflow menu. Cmd/Ctrl+B, I, and K work in both modes. The inline link form preserves selection. The last chosen mode is stored locally under `studio-writing-mode`.
- Visual renders with React Markdown and GFM on entry, uses browser editing commands for selection and undo, and converts visual input to Markdown via Turndown, including tables and footnotes. Paste in Visual accepts plain text. The title, document controls, and save state sit above the writing surface.
- Existing private drafts autosave after 1.2 seconds of inactivity. **Save draft** (or Cmd/Ctrl+S) saves immediately. **Publish** requires a title and body. Once published, body changes stay local until **Update public post** or Cmd/Ctrl+S. **Unpublish article** in Post settings asks for confirmation and returns the article to Drafts.
- The writer keeps unsaved fields in the current tab’s `sessionStorage` and restores them on reopen at the same server version. A conflicting write leaves the current text in place to copy; the next load shows the current server version. Closing the tab clears the recovery buffer. The legacy direct compose flow has an in-page leave check and browser unload warning until first save.

### Photos and chess

- `app/admin/photos/PhotoStudio.tsx` uses the existing `GET/POST/PATCH/DELETE /api/travel` endpoints. It shows a large preview of the active photo and keeps unsaved fields in memory when another thumbnail is selected. Batch uploads use the native picker and preserve existing background variant warming. Delete asks for confirmation.
- The **Globe pin** selects from `content/places.json`. An explicit pin change sends `geoPlace` with the metadata and snaps to the place’s coordinates (`geo_source = 'manual'`). **No pin** removes the current pin. Caption and song edits preserve the current inferred or manual location.
- `app/admin/chess/page.tsx` uses the existing board and owner move and reset logic, with `/api/chess/admin` using the same owner-and-editor guard as the other Studio APIs.

## 10) Rendering and caching model

- Most public pages are server components.
- Home, writings, and photography use ISR (`revalidate = 60`); the travel globe revalidates hourly (`revalidate = 3600`).
- Route-level ISR and `revalidatePath(...)` control public post freshness. `fetchPostBySlug` also deduplicates the article and metadata reads per server render with React `cache()`.
- Home-page Spotify data is client-polled and backed by a dynamic no-store API route.
- Admin routes are dynamic/interactive:
  - `export const dynamic = "force-dynamic"` on `app/admin/layout.tsx`
  - runtime auth + fetch-based state updates in browser clients
- Admin/editor API route handlers (`/api/posts`, `/api/posts/[id]`, `/api/travel` + its `/api/photos` re-export) build their cookie-bound Supabase client via `createFreshRouteHandlerClient()` (`lib/supabaseRoute.ts`), which overrides `global.fetch` with `cache: "no-store"`. Without it, Next 14 data-caches the `requireEditor` auth check and post/photo reads within a warm instance — same bug class as the `lib/spotify.ts` service client.

Studio uses one server action for sign-in. Content changes use the existing route handlers.

## 11) Styling system

All styles are in `app/globals.css` with a lightweight class-based approach:

- CSS variables for palette/sizing (`--bg`, `--fg`, `--border`, etc.)
- Global theme tokens for light and dark modes (`:root` and `:root[data-theme="dark"]`) used by cards, forms, editor controls, photo modals, and activity ribbon gradients
- Shared layout helpers: `container`, `section`, `card`
- Typographic distinction via sans + serif fonts
- Header-level `ThemeToggle` control in `site-header` toggles mode across the whole site and persists preference in `localStorage` (`site-theme`)
- Specific classes for editor/auth/forms and travel views (`editor-shell`, `editor-mode-toggle`, `markdown-editor`, `checkbox-row`, `post-row`, `photo-stage`, `photo-justified-row`, `photo-justified-tile`, `photo-zoom-slider`, `photo-tile`, `photo-modal`, `photo-admin-grid`, etc.)

No Tailwind or CSS Modules are used.

## 12) Environment and setup contract

The app reads standard Next.js env files. In this workspace, a root `.env` is used.

Required env vars:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `DATABASE_URL` (server-side Postgres connection convenience)
- `SUPABASE_DB_URL` (session pooler DSN for SQL tooling)
- `SUPABASE_DB_URL_TRANSACTION` (transaction pooler DSN for SQL tooling)
- `SPOTIFY_CLIENT_ID` (Spotify app client ID)
- `SPOTIFY_CLIENT_SECRET` (Spotify app client secret)
- `SPOTIFY_REFRESH_TOKEN` (OAuth refresh token tied to the Spotify account)
- `SPOTIFY_REDIRECT_URI` (redirect URI used during one-time token bootstrap)
- `SPOTIFY_TIMEZONE` (IANA timezone used for "today" stats; defaults to `America/Chicago`)

Optional env vars:

- `NEXT_PUBLIC_DUOLINGO_STREAK_ICON_DONE` (custom icon URL for "streak completed today")
- `NEXT_PUBLIC_DUOLINGO_STREAK_ICON_PENDING` (custom icon URL for "streak not completed today")
- `SUPABASE_SERVICE_ROLE_KEY` (server-only key used by `/api/spotify/live` to persist recent plays and compute exact weekly top artists; without it, weekly artist ranking falls back to recent-play window data only)
- `CRON_SECRET` (required in Vercel production if enabling the protected `/api/spotify/sync` and `/api/travel/prewarm` cron routes)
- `NEXT_PUBLIC_BAKE_CDN_URL` (optional override for the model and lightmap base; without it, the model is committed in `public/` and lightmaps use the public versioned Supabase CDN)

Setup sequence:

1. `npm install`
2. Create `.env` (or `.env.local`) and populate Supabase vars + Spotify `CLIENT_ID`, `CLIENT_SECRET`, `REDIRECT_URI`, and `TIMEZONE` (add `SUPABASE_SERVICE_ROLE_KEY` if you want exact weekly top-artist aggregation)
3. Generate Spotify refresh token:
   - Run `npm run spotify:token` and open the printed Spotify authorize URL
   - Approve the requested scopes and copy the `code` query parameter from the redirect URL
   - Run `SPOTIFY_AUTH_CODE="<code>" npm run spotify:token` and copy the printed `SPOTIFY_REFRESH_TOKEN`
   - Add that token to `.env`
4. Run SQL in `supabase/schema.sql` (includes `spotify_recent_tracks` and `spotify_top_artists_last_days(...)`)
5. Create Supabase auth user
6. Ensure `jasonlatz0@gmail.com` has a `public.profiles` row with `is_editor = true`
7. `npm run dev`
8. Use `/admin` to manage posts and upload travel
9. In Vercel production, set `CRON_SECRET` and keep `vercel.json` cron enabled for daily `GET /api/spotify/sync` plus daily `GET /api/travel/prewarm` (`30 12 * * *`, Hobby-safe)

### 12.1 Current provisioned state (completed on March 4, 2026 local time)

The following infrastructure work has already been completed in this repository session:

1. Supabase CLI installed locally (`supabase 2.75.0`).
2. Remote database schema applied successfully from `supabase/schema.sql`.
3. Verified remote tables exist:
   - `public.posts`
   - `public.profiles`
   - `public.photos`
4. Verified RLS policies exist:
   - `Editors can manage posts`
   - `Public can read published posts`
   - `Profiles are editable by owner`
   - `Profiles are viewable by owner`
   - `Profiles insert by owner`
   - `Public can read photos bucket`
   - `Editors can upload photos bucket`
   - `Editors can update photos bucket`
   - `Editors can delete photos bucket`
   - `Public can read photos metadata`
   - `Editors can manage photos metadata`
5. Local `.env` populated with project URL + anon key + DB connection URLs.
6. `.gitignore` updated to ignore:
   - `.env`
   - `supabase/.temp`
7. Verified auth user exists:
   - `jasonlatz0@gmail.com`
8. Applied direct Supabase SQL updates:
   - `public.can_self_assign_editor()` function added
   - profile insert/update policies tightened so only `jasonlatz0@gmail.com` can set `is_editor = true`
   - upserted `public.profiles` row for `jasonlatz0@gmail.com` with `is_editor = true`
9. Verified current role state:
   - `jasonlatz0@gmail.com` resolves to editor (`is_editor = true`)
10. Applied and verified travel storage infrastructure on March 3, 2026 (America/Chicago):
   - `storage.buckets` contains `photos` (`public = true`, `file_size_limit = 26214400`)
   - `allowed_mime_types` for `photos`: jpeg/png/webp/gif/avif/heic/heif
   - storage policies for `photos` confirmed in `pg_policies`
11. Applied and verified photo metadata table infrastructure on March 4, 2026 (America/Chicago):
   - `public.photos` table exists with `storage_path`, `location`, `description`, `song_title`, `song_url`
   - `photos_created_at_idx` exists and `update_photos_updated_at` trigger is active
12. Applied and verified Spotify history aggregation infrastructure on March 4, 2026 (America/Chicago):
   - `public.spotify_recent_tracks` table exists
   - `spotify_recent_tracks_played_at_idx` exists
   - `public.spotify_top_artists_last_days(window_days, max_results)` exists
   - `public.spotify_recent_tracks` has RLS enabled with no public policies

### 12.2 Supabase connectivity notes for future agents

For this project reference (`qllalbklzxtsvqzszigo`):

1. Direct host `db.<project-ref>.supabase.co` resolved to IPv6 in this environment and was not reliably routable.
2. Pooler host worked for schema/application tasks:
   - `aws-1-us-east-1.pooler.supabase.com:5432` (session pooler)
   - `aws-1-us-east-1.pooler.supabase.com:6543` (transaction pooler)
3. If direct DB host fails with route/DNS issues, prefer pooler DSNs for CLI and `psql` operations.

### 12.3 Spotify OAuth notes

1. Spotify refresh tokens are generated via `scripts/spotify-refresh-token.mjs` and are not returned by the dashboard UI directly.
2. The helper script auto-loads `.env` and `.env.local`, so `npm run spotify:token` works without manual `export` steps.
3. A refresh token is typically returned only on a fresh authorization; if missing, remove the app from account permissions and re-authorize.
4. Header stats are "same-day within recent 50 plays," so heavy listening sessions may exceed the available history window.
5. Duolingo fire icon state is derived from `streakEndDate` compared to the browser's local calendar date; custom icon URLs can be configured through `NEXT_PUBLIC_DUOLINGO_STREAK_ICON_DONE` and `NEXT_PUBLIC_DUOLINGO_STREAK_ICON_PENDING`.

## 13) Security model summary

The app depends on three layers together:

1. Supabase auth session cookies (middleware + auth helpers)
2. App-level checks for the owner email and editor role (`requireEditor`) in Studio and its protected API routes
3. Supabase RLS policies (authoritative DB enforcement, including restricted self-assignment of editor role)

Even if an API check were missed, RLS still limits unauthorized post/storage mutations.

## 14) Known limitations and behavior edges

1. `dangerouslySetInnerHTML` renders stored HTML directly on post pages. There is no explicit sanitization in code, so trust currently relies on editor-only access.
2. A changed permalink requires using the new article URL; old slugs are revalidated so they stop serving the article.
3. No delete/unpublish history or versioning.
4. Unit tests cover editor text/markdown commands and publish-date behavior, but there are no integration or end-to-end test suites yet.
5. `app/loading.tsx` provides a shared loading state that leaves navigation available. Home's selected writing and the writings archive have local Suspense fallbacks; desk loading keeps a poster and direct links available.
6. Page metadata now has route-specific titles/descriptions for the primary public pages, but it does not yet include a configured production `metadataBase`, canonical URLs, or custom Open Graph imagery.
7. Spotify "today" stats are approximate because `/me/player/recently-played` returns only the latest 50 tracks.
8. Spotify now-playing and recent-play endpoints depend on account/app permissions and may return `502` via `/api/spotify/live` when OAuth scope or account constraints are not satisfied.
9. Weekly top artists become fully accurate only after `public.spotify_recent_tracks` has accumulated at least a week of play data; new deployments start with partial week history.
10. Travel mosaic now supports metadata and admin-side delete actions, but ordering is still based on storage object creation time and there is no manual ordering UI yet.
11. `npm audit --omit=dev` still reports two high-severity advisories in the Next.js/PostCSS dependency chain. The critical Next.js finding and fixable transitive findings were removed by upgrading to `next@14.2.35` and applying non-breaking audit fixes; npm's remaining offered remediation is a breaking upgrade to Next.js 16, which must be planned together with the React/React Three Fiber stack rather than forced into a presentation pass.

## 15) End-to-end request flow examples

### Public archive visit (`/writings`)

1. Request hits Next app route.
2. `WritingsPage` server component calls `fetchPublishedPosts()`.
3. Supabase returns rows where `published = true` (enforced by query + RLS).
4. The plain page title appears immediately; the published list resolves into chronological title/date links, newest first.
5. Result can be served from ISR cache for up to 60 seconds.

### Admin save post (`/admin`)

1. User opens `/admin`; signed-in non-editors are redirected to `/writings`.
2. Editor signs in through the Studio form.
3. Editor clicks **New draft**; dashboard creates a draft and routes to `/admin/:id`.
4. Editor writes in markdown mode or visual mode; visual edits sync back to markdown automatically.
5. Client submits JSON to `PATCH /api/posts/:id` (or `POST /api/posts` when using `/admin/new` fallback).
6. Route handler creates Supabase route client from request cookies.
7. `requireEditor` checks authenticated owner email and `profiles.is_editor`.
8. On success, handler writes to `public.posts`.
9. RLS re-validates permission at DB layer.
10. A published article appears on `/writings` and can appear in the homepage selection.

### Admin upload travel photos (`/admin/photos`)

1. Editor opens `/admin/photos` and signs in (if needed).
2. Editor chooses multiple files from the browser file picker.
3. Client sends multipart request to `POST /api/travel` with `files[]`.
4. Route handler builds Supabase route client from cookies and runs `requireEditor`.
5. Accepted files upload to bucket `photos`; matching metadata rows are created/upserted in `public.photos`.
6. After upload success, admin triggers deep client-side warmup for uploaded photos using `UPLOAD_WARM_WIDTHS` (`320..2200` step `96`) so first visitors are more likely to hit warm transformed variants.
7. Photos loads the catalog via `GET /api/travel`; metadata saves use `PATCH /api/travel`; photo deletions use `DELETE /api/travel`.
8. Storage and table policies re-validate editor permission on write operations.
9. `/photography` reads merged storage + metadata rows via `lib/photos.ts`; `PhotoMosaic` mounts only the first batch of photos at first paint and appends the next batches via an intersection sentinel so network fetches happen progressively during scroll.
10. `PhotoMosaic` computes justified rows from per-photo aspect ratios so visible photos rewrap for best fit as viewport or zoom changes, and chooses row breaks that keep visual scale close to the selected zoom value.
11. Mosaic tiles use width-only transformed URLs (`q92` target, `resize=contain`) to keep captured aspect ratios while reducing transfer/decode cost; requested widths are quantized into fixed buckets so small zoom drags reuse cached image variants.
12. If a transformed tile request fails, `PhotoMosaic` falls back that tile to its original public object URL so zoom-level edge cases do not show a broken image icon.
13. `/travel` includes a draggable zoom slider (25% to 200%) with a single Reset action and no on-screen percentage text labels; zoom changes row target height and triggers reflow (instead of scaling one fixed block), with `100%` tuned to the denser look that was previously around `200%`. Zoom control state is deferred for row recomputation to keep slider interaction smooth.
14. Gallery-link intent on Books and Experience warms two previews via `GET /api/travel/prefetch`. On the current Hobby-plan deployment, Vercel cron calls `GET /api/travel/prewarm` once daily to refresh a light top-image variant set. Both routes intentionally use the limited `{ path, url }` helper in `lib/photos.ts` so they only list the top storage objects they warm instead of rebuilding the full `/travel` metadata catalog.
15. Clicking a photo opens metadata in the modal with the original image URL.

## 16) File-by-file quick reference

- `app/layout.tsx`: global app shell and typography setup, plus Supabase preconnect/dns-prefetch hints and background travel warmup mount.
- `app/not-found.tsx`: designed 404 recovery with links back home and to writings.
- `app/error.tsx`: client error boundary with retry and home recovery actions.
- `app/page.tsx`, `app/landing.css`, `public/home-desk-{desktop,tablet,mobile}-{light,dark}-v4.webp`: interactive Blender still, selected writings, book list link, viewport-deferred activity ribbon.
- `app/travel/page.tsx`: interactive 3D globe shell backed by cached geolocated photo groupings.
- `app/travel/quality-lab/page.tsx`: side-by-side travel image quality comparison route for evaluating `q92`, `q90`, and original delivery against the same photos.
- `app/photography/page.tsx`: public gapless justified photo mosaic with zoom controls and metadata details.
- `app/writings/page.tsx`, `app/writings/writings.css`: minimal chronological title/date archive and plain article styling.
- `app/writings/[slug]/page.tsx`: individual published post renderer + metadata.
- `app/experience/page.tsx`: static resume-style profile sections for education, work, projects, skills, and activities.
- `app/admin/layout.tsx`, `signIn.ts`: Studio owner gate and sign-in.
- `app/admin/page.tsx`, `photos/page.tsx`, `chess/page.tsx`: Writing, Photos, and Chess Studio sections.
- `app/admin/PostEditorPage.tsx`: markdown editor form, toolbar shortcuts, and editable single-pane markdown/visual toggle.
- `app/admin/new/page.tsx`: dedicated create route wrapping `PostEditorPage`.
- `app/admin/[id]/page.tsx`: dedicated edit route wrapping `PostEditorPage`.
- `app/api/spotify/live/route.ts`: server route for Spotify now-playing, daily stats, playlist context, last-10 listening history, and weekly top artists.
- `app/api/travel/route.ts`: editor-only photo API (`GET` list, `POST` upload, `PATCH` metadata, `DELETE` photo).
- `app/api/travel/prefetch/route.ts`: public top-12 travel manifest for cross-page background warmup, backed by the limited path/url helper rather than the full photo catalog join.
- `app/api/travel/prewarm/route.ts`: cron-protected endpoint that warms top travel transformed variants on a daily Hobby-safe schedule using the same limited helper.
- `app/api/photos/route.ts`: legacy compatibility alias that re-exports `/api/travel` handlers.
- `app/api/posts/route.ts`: list/create post APIs (editor-only).
- `app/api/posts/[id]/route.ts`: fetch/update single post API (editor-only).
- `components/SpotifyNowPlaying.tsx`: resilient polling UI for the Spotify home-page ribbon row (with long-track marquee behavior) + expandable detail panel with nested recent-tracks and top-artists dropdowns.
- `components/DuolingoStreak.tsx`: resilient polling UI for the Duolingo home-page ribbon row + expandable detail panel.
- `components/ThemeToggle.tsx`: client-side light/dark theme switcher in the site header (persists selection and respects system preference when no explicit selection exists).
- `components/SiteFooter.tsx`: footer with dynamic copyright year and external links to LinkedIn, GitHub, and Instagram.
- `components/SiteNav.tsx`: primary navigation (includes `/travel` link).
- `app/desk/page.tsx`, `components/desk/DeskHero.tsx`: opt-in room, poster-first capability gate, scene error boundary, and loading recovery links.
- `components/desk/DeskInteractive.tsx`: desk panels, audio, live-data orchestration, and dynamically loaded scene.
- `components/desk/BakedDeskScene.tsx`: default baked Three.js scene with staged overlays and compilation before drawing; uses the committed static-only model plus versioned CDN lightmaps unless overridden.
- `lib/desk-assets.ts`: shared model URL and active lightmap preload manifest.
- `app/loading.tsx`: shared route fallback that keeps the header available.
- `components/PhotoMosaic.tsx`: justified row packer with progressive top-down batch loading, width-only `q92` transformed tile URLs (`resize=contain`) with quantized width buckets and per-tile original-URL fallback on transform errors, draggable 25%-200% zoom + reset (no on-screen percent labels) that reflows rows (with `100%` mapped to the denser former `200%` look and deferred layout recompute), human-readable photo labels, and a focus-managed metadata modal on `/photography`.
- `components/TravelBackgroundWarmup.tsx`: warms two previews on Photography link intent from Books and Experience.
- `lib/posts.ts`: public content fetch functions.
  - reuses one public Supabase client per server runtime for public post reads
  - exposes separate archive-list, newest-post summary, and slug-detail fetch helpers
  - used by home page and writings pages for published content lists/details
- `lib/photos.ts`: merged photo catalog helper for `/travel`, limited path/url helper for background warmup routes, and compatibility re-export of the render URL builder.
- `lib/photo-url.ts`: pure public render URL builder; browser callers use this module to avoid bundling the server catalog/Supabase client.
- `lib/travel-image.ts`: canonical travel render quality/width constants, transformed URL builders, and warmup width sets shared by mosaic/background/admin/cron.
- `lib/spotify.ts`: Spotify token refresh, API fetches, and payload shaping.
- `lib/requireEditor.ts`: reusable editor authorization check.
- `lib/date.ts`: date formatting helper.
- `middleware.ts`: Supabase session middleware on admin/api routes.
- `supabase/schema.sql`: complete DB schema + triggers + RLS policies (including `public.photos` metadata table + storage policies).
- `scripts/spotify-refresh-token.mjs`: local command-line helper for Spotify OAuth token bootstrap.
- `vercel.json`: daily cron schedule for `GET /api/travel/prewarm` at `12:30 UTC`.

## 17) Practical next improvements (if you extend this code)

1. Add HTML sanitization before rendering `content`.
2. Preserve original first-publish timestamp (only set `published_at` on first publish).
3. Add optional soft-delete/archive behavior for posts (current delete request focuses on photos only).
4. Add automated tests for:
   - `requireEditor`
   - API route auth/validation
   - slug behavior
5. Add unsaved-change leave warnings on compose routes.
6. Add advanced travel controls (manual ordering, tag-based filtering, and bulk actions) in `/admin`.

## 18) Repository and git context

1. Remote repository exists and is public:
   - `https://github.com/Jason-Latz/jbl-site`
2. Primary branch:
   - `main`
3. Local `main` is configured to track `origin/main`.
4. The Vercel project `personal-website` is linked to `Jason-Latz/jbl-site` through the Vercel GitHub app. `main` is the production branch. Push verified bug fixes and approved releases to GitHub and let Vercel build and assign `www.jasonlatz.com` automatically. Use a feature branch for preview builds.
5. After a release, confirm Vercel reports a ready production deployment for the intended GitHub commit and that the live domain points to it. Smoke-test the affected routes on the live domain. The Git link, production branch and a successful GitHub Vercel status were verified on November 18, 2026.

## 19) Local runtime gotchas and resolved issues

1. Initial local run failed with `Module not found: Can't resolve '@/components/...` because path aliases were not configured.
2. `tsconfig.json` now includes:
   - `baseUrl: "."`
   - `paths: { "@/*": ["./*"] }`
3. Next.js dev startup auto-adjusted TS metadata:
   - `include` contains `.next/types/**/*.ts`
   - `plugins` contains `{ "name": "next" }`
4. Dependency install (`npm install`) generated `package-lock.json` and is required before first run.
5. During March 3, 2026 validation, forcing a fixed dev port avoided auto-port fallback (`npm run dev -- --port 3100`) and returned HTTP `200` for `/`, `/writings`, and `/admin`.
6. During March 3, 2026 travel rollout validation, `/travel` also returned HTTP `200` with ISR enabled.
7. Current article body format is markdown-first; legacy HTML bodies still render via fallback in `app/writings/[slug]/page.tsx`.
8. If dev logs show `Failed to find font override values for font Newsreader`, ensure `app/layout.tsx` keeps `adjustFontFallback: false` on the `Newsreader(...)` config.
9. `public/_bake` is intentionally gitignored. A clean checkout uses the committed static-only model plus public Supabase lightmaps; set `NEXT_PUBLIC_BAKE_CDN_URL=/_bake/cdn` only when that local asset tree actually exists (including `desk-window-uv1-slim82.glb`).

## 20) Agent checklist (quick start)

1. Confirm env file exists (`.env` or `.env.local`) with all Supabase keys/URLs.
2. Confirm `npm install` has been run (lockfile + `node_modules` present).
3. If Spotify home-page activity is expected to work, ensure `SPOTIFY_REFRESH_TOKEN` is populated (use `npm run spotify:token` to bootstrap it).
4. Start dev server with `npm run dev`.
5. If `/admin` access is needed, ensure `jasonlatz0@gmail.com` exists in `auth.users` and has `profiles.is_editor = true` (unless policy is intentionally changed).
6. Validate key routes: `/`, `/writings`, `/travel`, and `/admin`.
7. If DB schema drift is suspected, re-run `supabase/schema.sql` against pooler endpoint.
