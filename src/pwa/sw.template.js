// Service worker template. scripts/build.ts fills in the build id and the file list (see
// src/pwa/renderSw.ts) and writes dist/sw.js. All paths are relative to the worker's scope,
// because the site is served from a sub-path (GitHub Pages: /<repo>/).
const BUILD_ID = '__BUILD_ID__';
const FILES = __FILES__;
// Hashed JS and CSS of this build; the cached index.html must reference them (see install).
const ENTRY_ASSETS = __ENTRY_ASSETS__;
// Other sites of the same origin (github.io) have their own caches: only ever touch this prefix.
const PREFIX = 'warden-web-';
const CACHE = `${PREFIX}${BUILD_ID}`;
const url = (path) => new URL(path, self.registration.scope).href;

// No skipWaiting here: the page decides when the new version takes over (see src/pwa/update.ts).
// cache.addAll rejects if any file fails, so a half-cached version never installs.
// `cache: 'reload'` bypasses the HTTP cache. A deploy is not atomic for every visitor (CDN), so an
// index.html of another build can be served next to this sw.js; it would reference chunks this
// cache lacks and leave a white screen offline. So the cached pages must reference this build's JS
// and CSS, otherwise the cache is dropped and the install fails: the old worker and its cache stay.
async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map((path) => new Request(url(path), { cache: 'reload' })));
  for (const page of ['./', './index.html']) {
    const res = await cache.match(url(page));
    const html = res ? await res.text() : '';
    if (!ENTRY_ASSETS.every((name) => html.includes(name))) {
      await caches.delete(CACHE);
      throw new Error(`${page} does not belong to build ${BUILD_ID}`);
    }
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  const key = req.mode === 'navigate' ? url('./index.html') : req;
  event.respondWith(
    caches.open(CACHE)
      .then((cache) => cache.match(key))
      .then((hit) => hit || fetch(req)),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
