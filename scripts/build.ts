// Production build: dist/index.html (unhashed) + exactly one hashed JS and one hashed CSS file,
// the files from public/ (manifest, icons) and dist/sw.js generated from src/pwa/sw.template.js.
// Bun 1.3 names the HTML entrypoint's bundles `chunk-<hash>.js` / `chunk-<hash>.css` and merges
// CSS linked from the HTML with CSS imported from TSX into that one stylesheet.
import { cp, exists, readdir, rm } from 'node:fs/promises';
import { buildId, renderServiceWorker } from '../src/pwa/renderSw';

const pad = (n: number) => String(n).padStart(2, '0');
const now = new Date();
const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;

await rm('dist', { recursive: true, force: true });

const result = await Bun.build({
  entrypoints: ['src/index.html'],
  outdir: 'dist',
  minify: true,
  splitting: false,
  // Absolute URLs of files copied from public/: keep them as written instead of bundling them.
  // (A plain '/manifest.webmanifest' does not match; the '*' prefix form does.)
  external: ['*/manifest.webmanifest', '*/apple-touch-icon.png', '*/favicon.png'],
  define: { __BUILD__: JSON.stringify(stamp) },
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

const files = result.outputs.map((o) => o.path.split('/').pop()!);
const js = files.filter((f) => f.endsWith('.js'));
const css = files.filter((f) => f.endsWith('.css'));
if (js.length !== 1 || css.length !== 1 || !files.includes('index.html')) {
  console.error(`expected index.html + one .js + one .css, got: ${files.join(', ')}`);
  process.exit(1);
}

const publicFiles = (await exists('public')) ? await readdir('public', { recursive: true, withFileTypes: true }) : [];
const publicPaths = publicFiles.filter((e) => e.isFile()).map((e) => `${e.parentPath}/${e.name}`.slice('public/'.length));
const clash = publicPaths.filter((p) => files.includes(p) || p === 'sw.js');
if (clash.length > 0) {
  console.error(`public/ must not contain bundle outputs or sw.js: ${clash.join(', ')}`);
  process.exit(1);
}
if (publicPaths.length > 0) await cp('public', 'dist', { recursive: true });

// The service worker precaches everything in dist/ except itself; its build id changes with any file.
const cached = [...files, ...publicPaths].sort();
const id = buildId(await Promise.all(cached.map(async (path) => ({ path, bytes: await Bun.file(`dist/${path}`).bytes() }))));
const template = await Bun.file('src/pwa/sw.template.js').text();
await Bun.write('dist/sw.js', renderServiceWorker(template, id, cached, [js[0], css[0]]));

const distPaths = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((e) => e.isFile()).map((e) => `${e.parentPath}/${e.name}`.slice('dist/'.length)).sort();
const expected = [...cached, 'sw.js'].sort();
if (distPaths.join() !== expected.join()) {
  console.error(`unexpected dist/ contents: ${distPaths.join(', ')} (expected ${expected.join(', ')})`);
  process.exit(1);
}

console.log(`build ${stamp} (sw ${id}): ${distPaths.join(', ')}`);
