import { test, expect, type Page } from '@playwright/test';
import {
  APPROVED_OFFLINE_ASSET_MANIFEST,
  marketingMayCache,
  marketingServiceWorkerAllowed,
} from '../src/lib/offline-asset-manifest';

// Feature 27 US-27.1 / FR-001 / FR-002 (BP-MARKETING-OFFLINE-BOUNDARY-AC-001).
// Owner decision O-27-2: no caching or intercepting service worker ships, so
// the approved content-addressed manifest is empty. The proof is therefore:
// no worker registers, Cache Storage holds only manifest entries (none), and
// an incidental authenticated URL whose response carries `no-store`, a session
// cookie and tenant data is never cached and never served offline.

const CASE_NAME =
  'journey: BP-MARKETING-OFFLINE-BOUNDARY-AC-001: A marketing service worker may retain approved content-addressed public assets but cannot cache';

/** A mis-routed deep link into the portal, reached from the marketing origin. */
const INCIDENTAL_PATH = '/portal/admin/students?tenant=seeded-tenant';
const TENANT_MARKER = 'Seeded Learner of seeded-tenant';

async function recordRegisterCalls(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (!('ServiceWorkerContainer' in window)) return;
    const calls: string[] = [];
    Object.defineProperty(window, '__swRegisterCalls', { value: calls });
    const original = ServiceWorkerContainer.prototype.register;
    ServiceWorkerContainer.prototype.register = function (
      this: ServiceWorkerContainer,
      ...args: Parameters<ServiceWorkerContainer['register']>
    ) {
      calls.push(String(args[0]));
      return original.apply(this, args);
    };
  });
}

interface CacheInventory {
  registrations: number;
  registerCalls: string[];
  cacheUrls: string[];
}

/** Local inventory dump; reads only, uploads nothing. */
async function inventory(page: Page): Promise<CacheInventory> {
  return page.evaluate(async () => {
    const registrations =
      'serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : 0;
    const cacheUrls: string[] = [];
    if ('caches' in window) {
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) cacheUrls.push(request.url);
      }
    }
    const registerCalls =
      (window as Window & { __swRegisterCalls?: string[] }).__swRegisterCalls ?? [];
    return { registrations, registerCalls: [...registerCalls], cacheUrls };
  });
}

function manifestPath(url: string): string {
  const parsed = new URL(url);
  return parsed.pathname + parsed.search;
}

test.describe('US-27.1 marketing offline boundary (O-27-2: no service worker)', () => {
  test(CASE_NAME, async ({ page, context }) => {
    test.setTimeout(90_000);
    expect(APPROVED_OFFLINE_ASSET_MANIFEST, 'O-27-2: the approved manifest is empty').toEqual([]);
    expect(marketingServiceWorkerAllowed()).toBe(false);
    await recordRegisterCalls(page);

    // 1. Public pages: no worker registers and nothing enters Cache Storage.
    for (const path of ['/', '/features', '/pricing']) {
      await page.goto(path, { waitUntil: 'load' });
      await page.waitForLoadState('networkidle');
      const visited = await inventory(page);
      expect(visited.registerCalls, `${path} calls serviceWorker.register`).toEqual([]);
      expect(visited.registrations).toBe(0);
      expect(visited.cacheUrls.filter((u) => !APPROVED_OFFLINE_ASSET_MANIFEST.includes(manifestPath(u)))).toEqual([]);
    }

    // No worker script is served for a browser to install.
    for (const workerPath of ['/sw.js', '/service-worker.js']) {
      const response = await page.request.get(workerPath);
      const contentType = response.headers()['content-type'] ?? '';
      expect(
        response.status() === 200 && /javascript/i.test(contentType),
        `${workerPath} must not be served as a JavaScript worker`,
      ).toBe(false);
    }

    // 2. An incidental authenticated, tenant-bearing response with no-store.
    const incidentalUrl = new URL(INCIDENTAL_PATH, page.url()).toString();
    const incidentalHeaders = {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store, private',
      'set-cookie': 'bp_session=seeded; Path=/; HttpOnly; Secure; SameSite=Lax',
      'x-tenant-id': 'seeded-tenant',
      vary: 'Cookie',
    };
    await page.route(incidentalUrl, (route) =>
      route.fulfill({
        status: 200,
        headers: incidentalHeaders,
        body: `<!doctype html><html><body><h1>${TENANT_MARKER}</h1></body></html>`,
      }),
    );
    const response = await page.goto(incidentalUrl, { waitUntil: 'load' });
    expect(response?.headers()['cache-control']).toContain('no-store');
    await expect(page.getByText(TENANT_MARKER)).toBeVisible();

    // The boundary policy itself refuses it, whatever a future worker would do.
    expect(
      marketingMayCache({
        method: 'GET',
        path: INCIDENTAL_PATH,
        mode: 'navigate',
        status: 200,
        requestHeaders: new Headers({ cookie: 'bp_session=seeded' }),
        responseHeaders: new Headers(incidentalHeaders),
      }).allowed,
    ).toBe(false);

    await page.unroute(incidentalUrl);
    await page.goto('/', { waitUntil: 'load' });
    const afterIncidental = await inventory(page);
    expect(afterIncidental.registrations).toBe(0);
    expect(afterIncidental.cacheUrls, 'Cache Storage holds only manifest entries (none)').toEqual([]);
    expect(afterIncidental.cacheUrls.some((u) => u.includes('/portal/'))).toBe(false);

    // 3. A repeat offline visit cannot serve the authenticated response from any cache.
    await context.setOffline(true);
    let servedOffline = false;
    try {
      await page.goto(incidentalUrl, { waitUntil: 'load', timeout: 10_000 });
      servedOffline = (await page.content()).includes(TENANT_MARKER);
    } catch {
      servedOffline = false;
    } finally {
      await context.setOffline(false);
    }
    expect(servedOffline, 'the authenticated response was served from a cache while offline').toBe(false);
  });
});
