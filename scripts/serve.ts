// Static server for dist/ on port 4173 (Playwright and local checks). It serves the site under
// /warden-web/ like GitHub Pages does, so absolute paths that would break there break here too.
import { resolve, sep } from 'node:path';

const ROOT = resolve('dist');
const BASE = '/warden-web/';

Bun.serve({
  port: 4173,
  async fetch(req) {
    let path: string;
    try { path = decodeURIComponent(new URL(req.url).pathname); } catch { return new Response('Bad request', { status: 400 }); }
    if (path === BASE.slice(0, -1)) return Response.redirect(BASE, 301);
    if (!path.startsWith(BASE)) return new Response('Not found', { status: 404 });
    const rel = path.slice(BASE.length);
    const file = resolve(ROOT, rel === '' ? 'index.html' : rel);
    if (!file.startsWith(ROOT + sep)) return new Response('Not found', { status: 404 });
    const f = Bun.file(file);
    return (await f.exists()) ? new Response(f) : new Response('Not found', { status: 404 });
  },
});

console.log(`serving dist/ on http://localhost:4173${BASE}`);
