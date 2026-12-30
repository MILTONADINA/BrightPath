import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { findUnsupportedClaims, type ClaimClass } from './public-claims';
import { CAPABILITY_RULES } from './public-claims-capabilities';

// FR-026 (BP-OFFLINE-UNSUPPORTED-TRANSPORT-001), feature 57 / US-57.7
// (BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001): neither installability nor local
// caching MAY expose peer-to-peer sync, predictive private caching, guaranteed
// background delivery or recovery of lost device bytes; any such claim in
// product text MUST be refused.
//
// public-claims.test.ts holds the first set of positive controls. This file
// adds independent phrasings, the negative controls for honest copy, and the
// scan of every product-text surface a visitor or installer can read: the
// marketing pages and the portal's install manifest and offline page.
// Written, not run (owner order 2026-11-10). Run with
// `tsx --test src/lib/fr026-unsupported-transport-claims.test.ts`.

const TRANSPORT: ClaimClass = 'unsupported-transport';

function transportClaims(text: string): string[] {
  return findUnsupportedClaims(text)
    .filter((claim) => claim.claimClass === TRANSPORT)
    .map((claim) => claim.match);
}

function assertRefused(samples: readonly string[]) {
  for (const sample of samples) {
    assert.ok(transportClaims(sample).length > 0, `not refused: ${sample}`);
  }
}

/** Visible text of an HTML file: no style, script or tags. */
function visibleHtmlText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) sourceFiles(full, out);
    else if (/\.(?:ts|tsx|md|mdx)$/.test(entry) && !/\.test\./.test(entry)) out.push(full);
  }
  return out;
}

const APPS = resolve(__dirname, '../../..');
const MARKETING_APP = resolve(__dirname, '../app');
const PORTAL_PUBLIC = join(APPS, 'portal/public');

describe('FR-026 the closed vocabulary refuses each unproven transport', () => {
  it('FR-026 the unsupported-transport rule is part of the public-claims vocabulary', () => {
    assert.ok(CAPABILITY_RULES.some((rule) => rule.claimClass === TRANSPORT));
  });

  it('FR-026 refuses peer-to-peer phrasings', () => {
    assertRefused([
      'Teachers swap attendance peer-to-peer in the classroom.',
      'P2P sync between staff phones.',
      'Device to device syncing works with no server.',
    ]);
  });

  it('FR-026 refuses predictive private caching phrasings', () => {
    assertRefused([
      'Predictive private caching keeps report cards ready.',
      'BrightPath caches ahead of what you need.',
      'We cache in advance for every parent.',
    ]);
  });

  it('FR-026 refuses guaranteed background delivery phrasings', () => {
    assertRefused([
      'We guarantee background delivery of every message.',
      'Always background sync, even on a dead network.',
      'Grades upload in the background even if the app is killed.',
    ]);
  });

  it('FR-026 refuses lost-device byte recovery phrasings', () => {
    assertRefused([
      'Retrieve data from a damaged phone.',
      'Stolen device data will be restored.',
      'We restore files from your lost laptop.',
    ]);
  });

  it('FR-026 survives look-alike characters that would hide a claim', () => {
    assertRefused([
      'Sync peer\u2011to\u2011peer between devices.',
      'Peer-\u200Bto-peer sharing for classrooms.',
    ]);
  });

  it('FR-026 does not refuse honest copy about connectivity and loss', () => {
    for (const honest of [
      'Unsynced work on a lost or broken phone cannot be recovered.',
      'Changes are sent when the app is open and the connection returns.',
      'Background delivery is not guaranteed; open the app to finish sending.',
      'The portal needs an internet connection.',
    ]) {
      assert.deepEqual(transportClaims(honest), [], honest);
    }
  });
});

describe('FR-026 no product-text surface exposes an unproven transport', () => {
  it('FR-026 marketing page sources state no unproven transport', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(MARKETING_APP)) {
      // INV-VERIFY-024: the page text is fed straight to the production claim
      // analyser, so a regression in findUnsupportedClaims fails this sweep.
      for (const claim of findUnsupportedClaims(readFileSync(file, 'utf8'))) {
        if (claim.claimClass !== TRANSPORT) continue;
        offenders.push(`${file.slice(MARKETING_APP.length + 1)}: ${claim.match}`);
      }
    }
    assert.deepEqual(offenders, []);
  });

  it('FR-026 the install manifest promises no unproven transport or offline mode', () => {
    const manifest = JSON.parse(readFileSync(join(PORTAL_PUBLIC, 'manifest.json'), 'utf8')) as Record<
      string,
      unknown
    >;
    const text = [manifest.name, manifest.short_name, manifest.description]
      .filter((value): value is string => typeof value === 'string')
      .join(' ');
    const classes = findUnsupportedClaims(text).map((claim) => claim.claimClass);
    assert.ok(!classes.includes(TRANSPORT), text);
    assert.ok(!classes.includes('offline'), text);
  });

  // KNOWN GAP (recorded, not fixed here: the file is outside this row's paths).
  // apps/portal/public/offline.html is still served as a static page and tells
  // the reader "BrightPath works offline!" and "Changes made offline will
  // automatically sync when you're back online." The first is an offline claim
  // the portal does not support (LB-18); the second promises delivery the
  // portal cannot make. This case fails until the page is removed or rewritten.
  it('FR-026 the portal offline page promises neither offline work nor automatic delivery', () => {
    const text = visibleHtmlText(readFileSync(join(PORTAL_PUBLIC, 'offline.html'), 'utf8'));
    const classes = findUnsupportedClaims(text).map((claim) => claim.claimClass);
    assert.ok(!classes.includes(TRANSPORT), `transport claim in offline.html: ${text}`);
    assert.ok(!classes.includes('offline'), `offline claim in offline.html: ${text}`);
    assert.doesNotMatch(text, /automatically\s+sync/i);
  });
});
