# Warden (web)

A small offline training log that installs as an app from the browser: pick a plan, work through
its days, log your sets, add free activities. It is the trimmed-down web sibling of the Android app
[workout-warden](https://github.com/Gh05d/workout-warden) and uses the same plans.

**Open it:** https://gh05d.github.io/warden-web/

## What it does

- **Plans:** choose one of the built-in plans; each week is a copy of the plan, so your history never changes when a plan does.
- **Day tracking:** weight and reps per set, the values from last time as a hint, mark exercises complete, finish the day.
- **Timer:** rest presets and a countdown for timed exercises, with beeps and vibration where the phone allows it.
- **Activities:** log surfing, running and the like with date, duration and (for runs) distance.
- **Backup:** export everything to a file and restore it on another device.

## Your data

There is no account and no server. Everything lives in this browser on your device, and the app
makes no requests to anyone after it has loaded. That also means: **the backup file is the only copy.**
Clearing the browser's site data, or uninstalling the app on some phones, deletes your log.

## Install

- **iPhone (Safari):** Share → Add to Home Screen.
- **Android (Chrome):** menu → Install app (or Add to Home screen).

Installed, it starts without a network connection.

### Known limits

- A phone that is locked or showing another app does not run the timer's alarm. The countdown
  itself stays correct (it is based on the clock), and the screen is kept on while it runs where
  the browser supports that. On iPhones the beep follows the silent switch.
- The exercise videos are plain links to YouTube and need a connection.

## Development

Needs [Bun](https://bun.sh).

```bash
bun install
bun test                 # unit tests
bun run typecheck
bunx playwright test     # browser tests (WebKit + Chromium), builds first
bun run build            # dist/
bun run serve            # dist/ on http://localhost:4173/warden-web/
```

A push to `main` runs the tests and deploys `dist/` to GitHub Pages.

### Where the plans come from

`src/seeds/seeds.json` is generated, not written: the plans are maintained in the Android app's
Kotlin seeds. To take over changes, run in a checkout of workout-warden next to this one

```bash
./gradlew :app:testDebugUnitTest --tests 'com.workoutwarden.seeds.SeedExportTest'
```

and then here `bun run seeds`, which checks the export and rewrites `seeds.json`.

## License

[MIT](LICENSE)
