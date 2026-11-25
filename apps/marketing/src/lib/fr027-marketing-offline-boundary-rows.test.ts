import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import {
  APPROVED_OFFLINE_ASSET_MANIFEST,
  isContentAddressedAssetPath,
  marketingMayCache,
  marketingServiceWorkerAllowed,
  type MarketingCacheCandidate,
} from './offline-asset-manifest';

/**
 * Feature 27 (BPA-OFFLINE-BOUNDARIES) row proofs for the marketing surface,
 * row BP-MARKETING-OFFLINE-BOUNDARY-001:
 *
 * - FR-001 (US-27.1): offline retention is limited to versioned, content-addressed
 *   public assets named in the approved manifest; a worker, if any, is scoped to
 *   those exact assets and never caches a navigation, API or authenticated response.
 * - FR-002 (US-27.1): a response carrying a session cookie, Authorization header,
 *   tenant data or Cache-Control: no-store never enters a marketing cache, even
 *   when reached through an incidental URL.
 *
 * Owner decision O-27-2: no caching or intercepting service worker ships, so the
 * approved manifest is empty and the inventory must be empty. Every assertion
 * below is bound to the shipped product code (the manifest constant and the
 * marketing cache guard), so removing the guarded behaviour fails the row.
 */

// test:contracts runs with apps/marketing as the working directory.
const APP_ROOT = resolve(process.cwd());
const ASSET = '/_next/static/chunks/app/page-1a2b3c4d5e6f7a8b.js';
const ROW = 'feature-27 BP-MARKETING-OFFLINE-BOUNDARY-001';

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

function sourceFiles(): string[] {
  return filesUnder(join(APP_ROOT, 'src')).filter(
    (f) => /\.(ts|tsx)$/.test(f) && !/(\.test\.|\.spec\.)/.test(f),
  );
}

function candidate(
  patch: Partial<MarketingCacheCandidate> = {},
): MarketingCacheCandidate {
  return {
    method: 'GET',
    path: ASSET,
    status: 200,
    requestHeaders: new Headers(),
    responseHeaders: new Headers({ 'cache-control': 'public, max-age=31536000, immutable' }),
    ...patch,
  };
}

describe(`${ROW} marketing offline boundary rows`, () => {
  it(`${ROW} FR-001: the shipped surface retains nothing — the approved manifest is empty, no worker is allowed and no worker script is published`, () => {
    assert.deepEqual([...APPROVED_OFFLINE_ASSET_MANIFEST], []);
    assert.equal(marketingServiceWorkerAllowed(), false);

    // No installable worker script anywhere a browser could fetch one.
    const publicFiles = filesUnder(join(APP_ROOT, 'public')).map((f) => f.toLowerCase());
    assert.deepEqual(
      publicFiles.filter((f) => /(sw|service-worker|worker|workbox)[^/]*\.js$/.test(f)),
      [],
    );
    // No route handler serves a worker at the conventional paths.
    const appFiles = filesUnder(join(APP_ROOT, 'src', 'app')).map((f) =>
      f.slice(APP_ROOT.length).replaceAll('\\', '/'),
    );
    for (const workerPath of ['sw.js', 'service-worker.js']) {
      assert.deepEqual(
        appFiles.filter((f) => f.includes(`/${workerPath}/`)),
        [],
        `${workerPath} must not be a route handler`,
      );
    }
  });

  it(`${ROW} FR-001: no application source registers a service worker or writes Cache Storage`, () => {
    const offenders = sourceFiles()
      .filter((f) =>
        /serviceWorker\s*\.\s*register|caches\s*\.\s*(open|put|add|addAll|delete)|CacheStorage/.test(
          readFileSync(f, 'utf8'),
        ),
      )
      .map((f) => f.slice(APP_ROOT.length));
    assert.deepEqual(offenders, []);
  });

  it(`${ROW} FR-001: a worker is admissible only for a non-empty manifest and only content-addressed assets may be named`, () => {
    // The worker gate is the manifest itself, never a build flag.
    assert.equal(marketingServiceWorkerAllowed([]), false);
    assert.equal(marketingServiceWorkerAllowed([ASSET]), true);

    assert.equal(isContentAddressedAssetPath(ASSET), true);
    for (const unversioned of [
      '/',
      '/pricing',
      '/_next/static/',
      '/_next/static/chunks/app/page.js',
      '/images/logo.png',
      `${ASSET}?v=1`,
      `${ASSET}#fragment`,
    ]) {
      assert.equal(
        isContentAddressedAssetPath(unversioned),
        false,
        `${unversioned} is not a versioned content-addressed asset`,
      );
    }

    // A manifest that wrongly names an unhashed public page cannot make it cacheable.
    assert.deepEqual(marketingMayCache(candidate({ path: '/pricing' }), ['/pricing']), {
      allowed: false,
      reason: 'not_content_addressed',
    });
    assert.deepEqual(
      marketingMayCache(candidate({ path: '/_next/static/' }), ['/_next/static/']),
      { allowed: false, reason: 'not_content_addressed' },
    );
  });

  it(`${ROW} FR-001: the worker scope is exact asset URLs, never a prefix, and a navigation, non-GET, API or non-200 response is never cacheable`, () => {
    // Exact match only: a prefix entry authorizes nothing.
    for (const prefix of ['/_next/static/', '/_next/static/chunks/app/', '/_next/']) {
      assert.deepEqual(marketingMayCache(candidate(), [prefix]), {
        allowed: false,
        reason: 'not_in_manifest',
      });
    }
    // The approved exact entry is the only admissible form.
    assert.deepEqual(marketingMayCache(candidate(), [ASSET]), { allowed: true });

    assert.deepEqual(marketingMayCache(candidate({ mode: 'navigate' }), [ASSET]), {
      allowed: false,
      reason: 'navigation',
    });
    assert.deepEqual(marketingMayCache(candidate({ method: 'POST' }), [ASSET]), {
      allowed: false,
      reason: 'non_get',
    });
    assert.deepEqual(marketingMayCache(candidate({ path: '/api/leads' }), [ASSET]), {
      allowed: false,
      reason: 'not_in_manifest',
    });
    for (const status of [204, 302, 304, 404, 500]) {
      assert.deepEqual(marketingMayCache(candidate({ status }), [ASSET]), {
        allowed: false,
        reason: 'non_200',
      });
    }
  });

  it(`${ROW} FR-002: a response carrying a session cookie, credential, tenant marker or no-store never enters the marketing cache`, () => {
    const cases: [string, Partial<MarketingCacheCandidate>][] = [
      [
        'credentialed_request',
        { requestHeaders: new Headers({ authorization: 'Bearer provider-token' }) },
      ],
      ['credentialed_request', { requestHeaders: new Headers({ cookie: 'bp_session=1' }) }],
      ['session_cookie', { responseHeaders: new Headers({ 'set-cookie': 'bp_session=1' }) }],
      ['tenant_data', { responseHeaders: new Headers({ 'x-tenant-id': 'tenant-a' }) }],
      ['no_store', { responseHeaders: new Headers({ 'cache-control': 'no-store' }) }],
      [
        'no_store',
        { responseHeaders: new Headers({ 'cache-control': 'No-Store, private' }) },
      ],
      ['no_store', { responseHeaders: new Headers({ 'cache-control': 'private' }) }],
      ['credential_vary', { responseHeaders: new Headers({ vary: 'Cookie' }) }],
      ['credential_vary', { responseHeaders: new Headers({ vary: 'Authorization' }) }],
    ];
    for (const [reason, patch] of cases) {
      assert.deepEqual(
        marketingMayCache(candidate(patch), [ASSET]),
        { allowed: false, reason },
        `a ${reason} response must never be cached`,
      );
    }

    // Defense in depth: the same credential axes deny even a listed exact asset.
    assert.deepEqual(
      marketingMayCache(
        candidate({
          path: ASSET,
          responseHeaders: new Headers({
            'cache-control': 'public, max-age=31536000, immutable',
            'set-cookie': 'bp_session=1',
          }),
        }),
        [ASSET],
      ),
      { allowed: false, reason: 'session_cookie' },
    );
  });

  it(`${ROW} FR-002: an authenticated response reached through an incidental URL is refused even when a manifest wrongly names that URL`, () => {
    const incidental = '/portal/admin/students?tenant=seeded-tenant';
    const authenticated = {
      requestHeaders: new Headers({ cookie: 'bp_session=seeded' }),
      responseHeaders: new Headers({
        'cache-control': 'no-store, private',
        'set-cookie': 'bp_session=seeded',
        'x-tenant-id': 'seeded-tenant',
        vary: 'Cookie',
      }),
    };

    // The literal incidental URL is never content-addressed: its query string
    // makes it a different resource on each visit.
    assert.deepEqual(marketingMayCache(candidate({ path: incidental, ...authenticated }), [incidental]), {
      allowed: false,
      reason: 'not_content_addressed',
    });
    // Without the query string it is still an unversioned route, not an asset.
    assert.deepEqual(
      marketingMayCache(candidate({ path: '/portal/admin/students', ...authenticated }), [
        '/portal/admin/students',
      ]),
      { allowed: false, reason: 'not_content_addressed' },
    );
    // Worst case: the mis-routed path looks content-addressed and the manifest
    // names it. Navigation and every credential axis still refuse it.
    const hashedRoute = '/portal/admin/students-1a2b3c4d5e6f7a8b.html';
    assert.equal(isContentAddressedAssetPath(hashedRoute), true);
    assert.deepEqual(
      marketingMayCache(candidate({ path: hashedRoute, mode: 'navigate', ...authenticated }), [
        hashedRoute,
      ]),
      { allowed: false, reason: 'navigation' },
    );
    assert.deepEqual(
      marketingMayCache(candidate({ path: hashedRoute, ...authenticated }), [hashedRoute]),
      { allowed: false, reason: 'credentialed_request' },
    );
    assert.deepEqual(
      marketingMayCache(
        candidate({
          path: hashedRoute,
          responseHeaders: new Headers({ 'cache-control': 'public', 'set-cookie': 'bp_session=1' }),
        }),
        [hashedRoute],
      ),
      { allowed: false, reason: 'session_cookie' },
    );
    assert.deepEqual(
      marketingMayCache(
        candidate({
          path: hashedRoute,
          responseHeaders: new Headers({ 'cache-control': 'public', 'x-tenant-id': 'tenant-a' }),
        }),
        [hashedRoute],
      ),
      { allowed: false, reason: 'tenant_data' },
    );
    assert.deepEqual(
      marketingMayCache(
        candidate({
          path: hashedRoute,
          responseHeaders: new Headers({ 'cache-control': 'no-store' }),
        }),
        [hashedRoute],
      ),
      { allowed: false, reason: 'no_store' },
    );
  });

  it(`${ROW} FR-002: under FIRST_SCHOOL_PORTAL_V1 the empty manifest denies every response, so the cache inventory is empty`, () => {
    const inventory: [MarketingCacheCandidate, string][] = [
      [candidate({ path: '/', mode: 'navigate' }), 'navigation'],
      [candidate({ path: '/features', mode: 'navigate' }), 'navigation'],
      [candidate({ path: '/pricing' }), 'not_in_manifest'],
      [candidate(), 'not_in_manifest'],
      [candidate({ path: '/api/leads' }), 'not_in_manifest'],
    ];
    for (const [entry, reason] of inventory) {
      assert.deepEqual(
        marketingMayCache(entry),
        { allowed: false, reason },
        `${entry.path} must not be retained offline`,
      );
    }
  });
});
