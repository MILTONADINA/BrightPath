import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

// INV-CONTRACT-019 inverse, for FIRST_SCHOOL_PORTAL_V1 section 6 (PWA mode off).
// The production build must emit no service worker and no precache manifest.
// The precache closure proof (pwa-critical-precache.check.ts) applies only when
// a release profile enables PWA mode.

const portalRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const distRoot = join(portalRoot, 'dist');

const FORBIDDEN_PATTERNS: Array<[string, RegExp]> = [
  ['service worker registration', /serviceWorker\.register\s*\(/],
  ['registerSW helper', /\bregisterSW\b/],
  ['Workbox precache manifest', /__WB_MANIFEST/],
  ['Workbox precaching call', /\bprecacheAndRoute\b/],
  ['Workbox module reference', /workbox-(?:precaching|core|routing|window|strategies)/],
];

function distFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) distFiles(full, out);
    else if (/\.(?:js|mjs|html)$/.test(entry)) out.push(full);
  }
  return out;
}

describe('PWA-off production build (INV-CONTRACT-019 inverse)', () => {
  it('emits no service worker script or Workbox output into dist', () => {
    assert.ok(existsSync(join(distRoot, 'index.html')), 'run the production build before this check');
    assert.equal(existsSync(join(distRoot, 'sw.js')), false, 'dist/sw.js must not be emitted');
    const workbox = readdirSync(distRoot).filter((name) => /^workbox-.*\.js$/.test(name));
    assert.deepEqual(workbox, [], 'no workbox-*.js may be emitted');
  });

  it('no emitted script or page registers a service worker or precaches assets', () => {
    const files = distFiles(distRoot);
    assert.ok(files.length > 0, 'expected emitted JS/HTML files to scan');
    const offenders: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const [label, pattern] of FORBIDDEN_PATTERNS) {
        if (pattern.test(text)) offenders.push(`${label}: ${file.slice(distRoot.length + 1)}`);
      }
    }
    assert.deepEqual(offenders, []);
  });
});
