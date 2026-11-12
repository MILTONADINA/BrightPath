import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import {
  APPROVED_OFFLINE_ASSET_MANIFEST,
  isContentAddressedAssetPath,
  marketingMayCache,
  marketingServiceWorkerAllowed,
} from './offline-asset-manifest';

// test:contracts runs from apps/marketing (pnpm --filter marketing).
const APP_ROOT = resolve(process.cwd());
const ASSET = '/_next/static/chunks/app/page-1a2b3c4d5e6f7a8b.js';

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

const candidate = (patch: Partial<Parameters<typeof marketingMayCache>[0]> = {}) => ({
  method: 'GET',
  path: ASSET,
  status: 200,
  requestHeaders: new Headers(),
  responseHeaders: new Headers({ 'cache-control': 'public, max-age=31536000, immutable' }),
  ...patch,
});

describe('marketing offline boundary (feature 27)', () => {
  it('FR-001: the approved manifest is empty and no service worker ships (O-27-2)', () => {
    assert.deepEqual([...APPROVED_OFFLINE_ASSET_MANIFEST], []);
    assert.equal(marketingServiceWorkerAllowed(), false);
    const publicFiles = filesUnder(join(APP_ROOT, 'public')).map((f) => f.toLowerCase());
    assert.equal(
      publicFiles.some((f) => /(sw|service-worker|worker|workbox)[^/]*\.js$/.test(f)),
      false,
    );
  });

  it('FR-001: no source file registers a service worker or opens Cache Storage', () => {
    const offenders = filesUnder(join(APP_ROOT, 'src'))
      .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith('.test.ts'))
      .filter((f) => /serviceWorker\.register|caches\.open|caches\.put/.test(readFileSync(f, 'utf8')));
    assert.deepEqual(offenders, []);
  });

  it('FR-001: only exact content-addressed manifest assets are cacheable, never by prefix', () => {
    assert.equal(isContentAddressedAssetPath(ASSET), true);
    assert.equal(isContentAddressedAssetPath('/pricing'), false);
    assert.deepEqual(marketingMayCache(candidate(), [ASSET]), { allowed: true });
    assert.deepEqual(marketingMayCache(candidate(), ['/_next/static/']), {
      allowed: false,
      reason: 'not_in_manifest',
    });
    assert.deepEqual(marketingMayCache(candidate({ mode: 'navigate' }), [ASSET]), {
      allowed: false,
      reason: 'navigation',
    });
  });

  it('FR-002: an authenticated or tenant-bearing response reached incidentally is never cached', () => {
    const cases: [string, Partial<Parameters<typeof marketingMayCache>[0]>][] = [
      ['credentialed_request', { requestHeaders: new Headers({ authorization: 'Bearer x' }) }],
      ['credentialed_request', { requestHeaders: new Headers({ cookie: 'bp_session=1' }) }],
      ['session_cookie', { responseHeaders: new Headers({ 'set-cookie': 'bp_session=1' }) }],
      ['tenant_data', { responseHeaders: new Headers({ 'x-tenant-id': 't-1' }) }],
      ['no_store', { responseHeaders: new Headers({ 'cache-control': 'no-store' }) }],
      ['credential_vary', { responseHeaders: new Headers({ vary: 'Cookie' }) }],
      ['non_200', { status: 302 }],
    ];
    for (const [reason, patch] of cases) {
      assert.deepEqual(marketingMayCache(candidate(patch), [ASSET]), { allowed: false, reason });
    }
  });

  it('US-27.1: with the V1 manifest the Cache Storage inventory admits nothing', () => {
    assert.equal(marketingMayCache(candidate()).allowed, false);
  });
});
