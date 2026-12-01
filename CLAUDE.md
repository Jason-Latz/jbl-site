# CLAUDE.md

Personal website of Jason Latz — Next.js 14 (App Router) + Supabase + plain CSS, deployed on Vercel.

**Active project: “The Desk.”** The current release candidate uses a Cycles
still and personal photo prints at `/`, with direct links to selected essays.
The interactive Three.js room opens on demand at `/desk`. Start with
`CODEBASE_GUIDE.md` for the architecture, `docs/PLAN.md` for the roadmap,
`docs/CONTEXT.md` for release status, and `docs/BAKING.md` for the still and
interactive bake runbooks.

## Commands

- `npm run dev` — dev server (use `-- --port 3100` if 3000 is taken)
- `npm run build` — production build; run this before declaring any work session done
- `npm run lint` — Next lint
- `npm run spotify:token` — one-time Spotify refresh-token bootstrap
- Bake pipeline (Stage 5, dev only): visit `/bake?room=<void|window>&theme=<light|dark>`
  on the dev server to export `bake/desk-<room>-<theme>.glb`, then render via
  `/Applications/Blender.app/Contents/MacOS/Blender -b --python scripts/bake/render_ab.py --
  --glb <glb> --room <room> --theme <theme> --out bake/renders`
  (Blender 5.1.2 via brew cask, pinned; headless only — it's a kiln, not a studio)

## Standing rules (Jason's stated preferences — keep this section current)

1. **Granular commits.** One logical thing per commit — a single object, a single behavior,
   a single fix. Imperative subject line, body explaining the why when non-obvious. Jason
   wants the commit history to read as a map of the project ("where everything is").
   Never batch unrelated changes.
2. **Docs stay live.** At the end of every working session update `docs/CONTEXT.md`
   (what changed, what's next, gotchas discovered). Tick off `docs/PLAN.md` items as they
   land. Update this CLAUDE.md whenever Jason states a new preference or a convention
   changes — that instruction itself is one of his preferences.
3. **Every object is personal.** Desk objects are procedurally modeled in code (no
   downloaded GLB assets), each in its own file, each detailed individually. Quality over
   speed; this is a showpiece.
4. **Content correctness.** Verify titles/authors/facts before rendering them
   (e.g. *The Wise Man's Fear* is by Patrick Rothfuss — Jason initially misattributed it;
   *The Power Law* is Sebastian Mallaby; *Moonwalking with Einstein* is Joshua Foer).
5. **Direct links come first.** Home uses the actual desk as a full-screen
   offline still. Keep the homepage free of a top banner. Put plain navigation below the artwork and omit links and shortcuts into the legacy 3D room. New desk interactions belong on the illustrated homepage first.
   Keep the lamp, record player, chessboard, and Jason’s prints clickable
   with HTML controls. Keep writing as HTML and link the books to /books.
6. **Graceful degradation is non-negotiable.** No-WebGL, reduced-motion, and weak devices
   get a designed fallback (not an apology). Content below the canvas stays real HTML.
7. **Ship verified bug fixes to production.** Use the linked Vercel project’s automatic
   production build from GitHub `main`. A bug-fix request authorizes the release after
   local verification. Confirm the deployed commit and smoke-test the fix on the live
   domain. Use feature branches for previewing other changes.
8. **Help readers navigate articles.** Show estimated reading time and a section outline
   from Markdown headings. Keep the Writings archive a plain chronological list.

## Design pillars

- Palette: warm paper / near-black stage (see mockups in session history). Scene tones:
  wood `#6b4a2f`-ish, cream `#f6f2e9`, accent coral `#c75833`, Spotify green only for live dots.
- **Theme = the lamp.** Light mode: IKEA Forså lamp ON (bright, warm desk). Dark mode:
  lamp OFF, very warm dim room (embers feel, laptop screen glows). Clicking the lamp
  toggles the site-wide theme; the header ThemeToggle stays in sync. Theme mechanism:
  `data-theme` attribute on `<html>` + localStorage key `site-theme`.
- Audio: needle-drop thunk + vinyl crackle are synthesized in Web Audio (no binary
  assets). Track audio = 30s previews matched via iTunes Search API (Spotify removed
  preview URLs for new API apps), streamed through a same-origin proxy so the analyser
  can read it. Audio only starts on user gesture (the needle click).

## 3D stack and conventions

- Pinned for React 18 / Next 14: `three@0.169`, `@react-three/fiber@^8.17`,
  `@react-three/drei@^9.114`. Do NOT bump fiber to v9 / drei to v10 (they need React 19).
- Scene code lives in `components/desk/`; one object per file in `components/desk/objects/`.
- Units are meters. The desk **top surface is y=0**; objects sit with their base at y=0
  and are centered at their own origin — `DeskScene` positions them via `layout.ts`.
- Materials come from `lib/three/materials.ts`; canvas-drawn textures via its
  `makeCanvasTexture` helper. Memoize geometry/materials with `useMemo`.
- Lighting: `RoomEnvironment` for IBL (no network HDR fetch), one warm spot from the lamp
  head, low warm ambient in dark mode. DPR clamped to ≤1.75.

## Gotchas

- **`supabase/schema.sql` is declarative — nothing auto-applies it.** Editing it
  (or shipping code that reads/writes a new column) does NOT change the live DB. If
  you add a column/table/RPC you MUST run it against prod (Supabase MCP
  `apply_migration`, or `psql` via the pooler DSN). Otherwise PostgREST fails the
  mismatched read/write with `42703 column … does not exist`, and the Spotify
  read/sync helpers **swallow** that error — so the symptom is a silently empty
  widget, not a crash. This froze Spotify history 2026-06-16→23 (a missing
  `duration_ms` column; see docs/CONTEXT.md). After any schema change verify with a
  real PostgREST read (`supabase-js .select()` of the new column), not just raw
  SQL. `schema.sql` is itself stale vs prod (`posts` has extra columns,
  `post_revisions` is absent) — treat the **live DB as authoritative**.
- **Never run `npm run build` while the dev server is running** — they share `.next`
  and the build fails with phantom `PageNotFoundError`s. Stop dev, `rm -rf .next`, build.
- Worktrees don't inherit `.env` — copy it from the main checkout
  (`cp ../../..../website/.env .env`).
- R3F pointer handlers raycast from `offsetX/offsetY`, which synthetic PointerEvents
  can't carry — in-canvas clicks can't be tested via JS dispatch; test by hand.
- iTunes preview files may come back `audio/x-m4p`; Chrome sniffs the container and
  plays them fine through the stream proxy.
- Supabase direct DB host resolves IPv6-only here; use the pooler DSNs
  (CODEBASE_GUIDE.md §12.2).
- **Next 14 data-caches supabase-js GET fetches in route handlers even with
  `dynamic = "force-dynamic"`** — reads go stale forever (responses in ~3 ms instead
  of a 50 ms+ round trip is the tell). Create service clients with
  `global: { fetch: (i, init) => fetch(i, { ...init, cache: "no-store" }) }`.
- A long-lived dev server can serve a **stale webpack chunk on cold loads** (runtime
  ReferenceError for a valid import) while HMR applies work fine — looks exactly like
  a code bug. Stop dev, `rm -rf .next`, restart.
- The DepthOfField `target` prop (postprocessing 6.36) silently kills ALL composer
  output. Damp a world-space focal point and write `cocMaterial.worldFocusDistance`
  instead. (DoF itself was deleted in the Stage 5 de-jank — only matters if it returns.)
- GLTFExporter serializes three.js lights as KHR punctual lights — the kiln's render
  script must delete them after import or the Cycles rig double-lights the scene.
  The SAME lights also load into the **runtime** `BakedDeskScene` GLB and
  double-light it: the MacBook's screen-glow point light came in baked at its
  export intensity (0.16), stuck on, throwing a bright "light from the computer"
  speck on the desk in BOTH themes — invisible to every runtime light/emissive
  knob because it lives in the asset. `BakedStatics` now hides ALL baked lights
  (`if (o.isLight) o.visible = false`); the runtime supplies its own lighting.
  When chasing a stray light that no knob moves, enumerate `scene.traverse`'s
  lights — a baked one won't be in any component.
- An emissive backdrop authored as `emissive + emissiveMap` with a BLACK base color
  exports its image to the glTF emissive slot but a black base-color factor. In Blender
  the bake script must rebuild it with `make_pure_emission` (clean Emission shader from
  the raw image) — the older `make_emissive` (base-color → emission) emits pure black.
- zsh does NOT word-split unquoted variables (`set -- $combo` stays one word) —
  write explicit commands or use `${=var}` in loops.
- `app/layout.tsx` imported `@mdxeditor/editor/style.css` without the dependency existing
  (pre-existing break at branch point; see docs/CONTEXT.md).
- **A revoked Spotify refresh token fails silently** (widgets just empty out). Re-run
  `npm run spotify:token` (Jason approves in a browser), then set `SPOTIFY_REFRESH_TOKEN` in
  Vercel (production, preview, development) and redeploy. `/api/spotify/health` is the canary
  (docs/CONTEXT.md 2026-11-10).
- Spotify: the live route makes ONE upstream call (now-playing); rolling 24-hour totals / recent /
  top-artists are read from the `spotify_recent_tracks` store, and the history sync is
  throttled OFF the read path (`maybeSyncHistory`, ≤1 per 3 min). Never reintroduce the
  per-poll sync — that was the rate-limit "maxing out" (docs/CONTEXT.md 2026-06-13).
  Stats stay approximate (windowed; recently-played lags real time).
- **The `spotify_recent_tracks` store NEVER contains the currently/just-played track
  and lags real time (recently-played is minutes-to-tens-of-minutes behind).** So
  `recentTracks[0]` is NOT a valid now-playing fallback — using it directly was the
  "old song shown forever after I stop" bug (docs/CONTEXT.md 2026-06-24). The headline
  for every surface goes through `lib/spotifyLeadTrack.ts` `selectLeadTrack`: live
  `nowPlaying` wins (covers pause too); a stored play only stands in as "last played"
  if its `playedAt` is within `LEAD_TRACK_FRESHNESS_MS`; else "Nothing playing right
  now". Don't reintroduce a raw `nowPlaying ?? recentTracks[0]`.
- **`selectLeadTrack` is clock-derived, so no memo may gate it on data identity.**
  `useSpotifyLive`'s value-equal poll bailout re-broke the "old song shown forever"
  bug in 2026-08-30: the store stops changing once Jason stops, so identical
  payloads bailed, nothing re-rendered, and the aged-out track stayed on the HUD.
  Any bailout must let a payload through while a stored headline is on screen.
- **Poll loops must take their FIRST read even when the tab is hidden.** A page
  can mount with `document.visibilityState === "hidden"` (cmd-clicked link,
  restored background tab, prerender). Gate the repeating cadence on visibility,
  never the initial fetch — that left the HUD, the chess board and the activity
  ribbon on their loading copy with no request sent. NOTE: the in-app preview
  pane is ALWAYS `hidden` (it also freezes rAF, so the 3D never reveals there).
- The white-noise filter (`isWhiteNoiseListening`) must run on EVERY read surface
  (live + stored recent + today-stats + top-artists) — a 3h white-noise track will
  otherwise headline as "last played" and add ~180 min to "today".
- The Spotify micro-cache + sync-throttle are per-warm-instance module singletons —
  they work in Vercel's serverless runtime but reset across Next dev recompiles, so under
  `npm run dev` every poll rebuilds/re-syncs. Looks broken in dev; correct in prod.
- The homepage is **immersive**: the 3D fills `100svh` and the nav floats over it as a
  theme-aware glass bar. All of it is scoped in `globals.css` with
  `:root:has(.desk-hero, .desk-hero-fallback)` so ONLY the homepage is affected — inner
  pages (and `:has()`-less browsers) keep the solid static header. Don't give `.desk-hero`
  a stacking context (transform/opacity/filter/z-index): the focus panel (`.desk-panel`)
  is lifted to `z-index:60` to sit above the fixed nav (`z 50`), which only works because
  both share the root stacking context.
- Portrait camera fov lives in the rig (`useCameraRig` → `PORTRAIT_FOV`, applied in
  `CameraDirector` on aspect flips), not just on the `<Canvas camera>` — the landscape
  fov (40) leaves only ~19° horizontal on a tall phone, so portrait widens it (54) and
  heroes the turntable+lamp cluster. The live `DeskScene` also fires a `[120,500,1200]ms`
  resize nudge on mount (like `BakedDeskScene`) so the canvas doesn't latch R3F's default
  300×150 on cold load and render squished.
