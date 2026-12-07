# CLAUDE.md

## Purpose

Offline training-log PWA (Bun + TypeScript + Preact): the trimmed-down web version of the Android app `~/Code/workout-warden` for the owner's friends, on iPhones and Android phones. Static files on GitHub Pages, https://gh05d.github.io/warden-web/ (public repo `Gh05d/warden-web`; a push to `main` tests, builds and deploys). No accounts, no server: the whole state is one document in `localStorage` (key `warden-web.doc`), the running timer under `warden-web.timer`. Started as a copy of the substructure of `~/Code/warden-pwa` (one fixed plan for one iPhone); the two share no code.

## Commands

Use `rtk proxy` for anything whose result you read (rtk summarises output and can hide failures):

```bash
rtk proxy bun test
rtk proxy bunx tsc --noEmit -p . ; echo $?
rtk proxy bunx playwright test      # e2e files are *.e2e.ts; builds and serves by itself
bun run build                       # dist/: index.html, one hashed JS, one hashed CSS, manifest, icons, sw.js
bun run serve                       # dist/ on http://localhost:4173/warden-web/
bun run seeds                       # take over the plans from workout-warden (see below)
```

## Rules

- **Everything relative.** The site lives under `/warden-web/` and shares the origin `gh05d.github.io` with the owner's other Pages sites. No URL in HTML, manifest, service worker or code starts with `/`; storage keys and cache names carry the `warden-web` prefix, and the service worker deletes only caches with that prefix. `scripts/serve.ts` serves under the same sub-path so a wrong path fails locally.
- Target Safari 16.4+ and current Chrome: `tsconfig` target ES2022; no CSS nesting; no code splitting (exactly one JS and one CSS file).
- Layout for 375 pt width; tap targets at least 44 px; inputs at least 16 px font size (iOS zooms otherwise).
- No requests to third parties: system fonts, no analytics, no embedded videos (video links are plain external links). The CSP is a `<meta>` tag in `src/index.html` (Pages sets no headers); it forbids inline scripts and inline `style=""` attributes in HTML, while Preact's `style={{…}}` is fine.
- UI strings English, identifiers English. Nothing personal in code or commits.
- Dependencies: runtime only `preact`; dev only `typescript`, `@types/bun`, `@playwright/test`. Exact versions.
- Every change to the document goes through `store.update()` (`src/store/appStore.ts`), which writes to `localStorage` synchronously before the UI re-renders. Inside an event handler pass an updater function and read results from it; the `doc` from `useStore()` is the last render's.
- A day's date is the local calendar day as `YYYY-MM-DD`, built from local date parts (`localDay`), never from a UTC timestamp.
- Import JSON with `with { type: 'json' }`: Playwright loads the test files under Node, which rejects the import otherwise ("No tests found"), while Bun and tsc let it pass.
- A file from `public/` that `src/index.html` links (manifest, icons, favicon) must be listed under `external` in `scripts/build.ts` (`'*/name'`), otherwise Bun tries to bundle it.
- Icons and favicon come from `python3 scripts/make-icons.py` (a dumbbell made of rectangles); never edit the PNGs by hand.
- Colours only via the CSS variables in `src/ui/styles.css`; square corners, 1 px rules, uppercase labels with letter spacing, tabular numbers ("Tactical Logbook", as in the Android app).

## Structure

- `src/seeds/`: `seeds.json` is generated (never edit it), `validate.ts` checks it at import time, in a test and at app start. To change plans: edit the Kotlin seeds in workout-warden, run its `SeedExportTest` (writes `app/build/seed-export/seeds.json`), then `bun run seeds` here and deploy. No revision logic is needed on this side: a week is a copy of the prescription taken by `startWeek`, new weeks get the new plan, old weeks keep theirs. Exercise video and description are looked up by slug at render time, so an exercise must never disappear from the catalogue.
- `src/domain/` is pure and unit-tested: `weeks.ts` (start/finish, entries, last-time lookup, labels), `timer.ts` (wall-clock countdown store), `activities.ts`, `dates.ts`, `numberInput.ts`.
- `src/store/`: `doc.ts` (schema, `parseDoc`, `MIGRATIONS`), `appStore.ts` (read-only mode when storage is unavailable or the stored schema is newer; a damaged document is set aside under `warden-web.doc.corrupt-<time>`), `backup.ts`, `exportFlow.ts`.
- `src/ui/`: one file per screen; navigation is a `Route` in `App.tsx` state (no URLs). The dock (timer bar + tabs) is `position: sticky; bottom: 0`.
- A schema bump needs a migration in `MIGRATIONS` that only adds, and a test that lifts a real older document.
- Timed exercises have no entries (`entries: []`), only the timer and MARK COMPLETE, as in the Android app. A circuit exercise has `sets` rows like any other; the rounds are only shown in the circuit header.

## Service worker and updates

- `scripts/build.ts` writes `dist/sw.js` from `src/pwa/sw.template.js`; the cache name carries a build id derived from all precached files. No `skipWaiting` in the worker.
- Update rule (`src/pwa/update.ts`): a new version takes over only on the home screen, without the finish banner and without a running timer. Entries are saved per keystroke, so a reload loses no data; the rule keeps the page from changing under the user's fingers and the timer's audio unlocked.
- The worker refuses to install when the fetched `index.html` does not reference this build's JS and CSS (a visitor can hit the CDN mid-deploy); the old version then simply stays until the next check.

## Testing limits

There is no iPhone here. Install to the home screen, offline start of the installed app, the numeric keyboard, the share-sheet export, the wake lock and the timer's beep on a real iPhone cannot be tested locally; Playwright WebKit is only an approximation, and its service worker support is unreliable (the offline test runs in Chromium only). Ask the owner to check on a device.
- Test effort: pure functions thoroughly, one browser test per screen flow.
- Looking at screens: `bun run serve` in the background plus a throwaway script under `e2e/` (only there does `@playwright/test` resolve) that takes screenshots with `webkit` at 375 × 667; delete it afterwards. In full-page screenshots the dock sits in the middle of the image; that is a capture artefact.
