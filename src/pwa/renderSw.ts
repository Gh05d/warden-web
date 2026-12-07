// Build-time helpers that turn src/pwa/sw.template.js into dist/sw.js.
import { createHash } from 'node:crypto';

/** First 12 hex chars of SHA-256 over all paths and contents, independent of the order of `files`. */
export function buildId(files: Array<{ path: string; bytes: Uint8Array }>): string {
  const hash = createHash('sha256');
  for (const file of [...files].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))) {
    hash.update(`${file.path}\0${file.bytes.length}\0`);
    hash.update(file.bytes);
  }
  return hash.digest('hex').slice(0, 12);
}

/**
 * Replaces `__BUILD_ID__`, `__FILES__` (JSON array of paths relative to the worker's scope plus './', sorted)
 * and `__ENTRY_ASSETS__` (JSON array of the hashed JS/CSS names this build's index.html must reference).
 * Everything stays relative: the site lives under a sub-path (GitHub Pages: /<repo>/).
 */
export function renderServiceWorker(template: string, id: string, paths: string[], entryAssets: string[] = []): string {
  const urls = ['./', ...paths.map((p) => './' + p)].sort();
  return template
    .replaceAll('__BUILD_ID__', id)
    .replaceAll('__FILES__', JSON.stringify(urls))
    .replaceAll('__ENTRY_ASSETS__', JSON.stringify([...entryAssets].sort()));
}
