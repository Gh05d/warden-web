import { expect, test } from 'bun:test';
import { buildId, renderServiceWorker } from '../../src/pwa/renderSw';
import { isStandalone, shouldApplyUpdate } from '../../src/pwa/update';

const f = (path: string, s: string) => ({ path, bytes: new TextEncoder().encode(s) });

test('buildId ignores file order, changes with content, is 12 hex chars', () => {
  expect(buildId([f('a.js', '1'), f('b.css', '2')])).toBe(buildId([f('b.css', '2'), f('a.js', '1')]));
  expect(buildId([f('a.js', '1')])).not.toBe(buildId([f('a.js', '2')]));
  expect(buildId([f('a.js', '1')])).toMatch(/^[0-9a-f]{12}$/);
});

test('renderServiceWorker fills in the build id and the sorted, scope-relative file list', () => {
  const out = renderServiceWorker('const B="__BUILD_ID__";const F=__FILES__;', 'abc123', ['index.html', 'app-1.js']);
  expect(out).toBe('const B="abc123";const F=["./","./app-1.js","./index.html"];');
});

test('renderServiceWorker bakes in the hashed JS and CSS names it was given', () => {
  const out = renderServiceWorker('const E=__ENTRY_ASSETS__;', 'abc123', [], ['chunk-aa11.js', 'chunk-bb22.css']);
  expect(out).toContain('chunk-aa11.js');
  expect(out).toContain('chunk-bb22.css');
});

test('shouldApplyUpdate only on the home screen, without finish notice and running timer', () => {
  const ok = { hasWaiting: true, onHome: true, finishNoticeVisible: false, timerRunning: false };
  expect(shouldApplyUpdate(ok)).toBe(true);
  expect(shouldApplyUpdate({ ...ok, hasWaiting: false })).toBe(false);
  expect(shouldApplyUpdate({ ...ok, onHome: false })).toBe(false);
  expect(shouldApplyUpdate({ ...ok, finishNoticeVisible: true })).toBe(false);
  expect(shouldApplyUpdate({ ...ok, timerRunning: true })).toBe(false);
});

test('isStandalone', () => {
  expect(isStandalone({ displayModeStandalone: false, navigatorStandalone: true })).toBe(true);
  expect(isStandalone({ displayModeStandalone: false, navigatorStandalone: undefined })).toBe(false);
});
