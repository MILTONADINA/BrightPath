import { test, expect, type Request } from '@playwright/test';
import {
  emptyBrowserState,
  sessionCookieVisibleToScript,
  sweepBrowserStateForCanaries,
  type BrowserStateSnapshot,
  type CredentialCanary,
} from '../src/lib/security/credential-canary-sweep';

/**
 * Feature 51 FR-004 / FR-007 / US-51.2 / SC-004: credential-canary sweep.
 *
 * Runs against a portal build made with VITE_BFF_WEB_SESSION=true (staging
 * artifact, LB-30); set E2E_BFF_WEB_SESSION=true for that run. Every backend
 * response is fulfilled here with fake data, so no live Supabase, Vercel or
 * provider is contacted and no real credential exists. Seeded canaries: the
 * typed password and the CSRF value the fake BFF returns. After sign-in none
 * may appear in localStorage, sessionStorage, document.cookie, IndexedDB,
 * Cache Storage, service-worker registrations or any URL, and the page must
 * not call Supabase or send an Authorization header to the API.
 */

const PASSWORD_CANARY = 'canary-typed-password-0001';
const CSRF_CANARY = 'canary-csrf-value-'.padEnd(43, 'x');
const CANARIES: CredentialCanary[] = [
  { label: 'typed-password', value: PASSWORD_CANARY },
  { label: 'csrf-value', value: CSRF_CANARY },
];
const BFF_ENABLED = process.env.E2E_BFF_WEB_SESSION === 'true';

async function readBrowserState(
  page: import('@playwright/test').Page,
): Promise<BrowserStateSnapshot> {
  const raw = await page.evaluate(async () => {
    const dump = (storage: Storage): Record<string, string> => {
      const out: Record<string, string> = {};
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key !== null) out[key] = storage.getItem(key) ?? '';
      }
      return out;
    };
    const cacheEntries: { cache: string; url: string; body: string }[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        const response = await cache.match(request);
        cacheEntries.push({
          cache: name,
          url: request.url,
          body: response ? await response.clone().text() : '',
        });
      }
    }
    const indexedDb: { database: string; stores: Record<string, string> }[] = [];
    for (const { name } of (await indexedDB.databases?.()) ?? []) {
      if (!name) continue;
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(name);
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      const stores: Record<string, string> = {};
      for (const storeName of Array.from(db.objectStoreNames)) {
        const store = db.transaction(storeName, 'readonly').objectStore(storeName);
        stores[storeName] = await new Promise<string>((resolve, reject) => {
          const request = store.getAll();
          request.onsuccess = () => resolve(JSON.stringify(request.result));
          request.onerror = () => reject(request.error);
        });
      }
      db.close();
      indexedDb.push({ database: name, stores });
    }
    const registrations = await navigator.serviceWorker.getRegistrations();
    return {
      localStorage: dump(localStorage),
      sessionStorage: dump(sessionStorage),
      cookies: document.cookie,
      indexedDb,
      cacheEntries,
      serviceWorkerScripts: registrations.flatMap((r) =>
        [r.active, r.waiting, r.installing]
          .map((w) => w?.scriptURL)
          .filter((u): u is string => typeof u === 'string'),
      ),
      urls: [
        location.href,
        ...performance.getEntriesByType('resource').map((e) => e.name),
      ],
    };
  });
  return { ...emptyBrowserState(), ...raw };
}

test.describe('BFF credential canary sweep', () => {
  test('US-51.2 sign-in leaves no canary in browser state and sends no Bearer or Supabase call', async ({
    page,
  }) => {
    if (!BFF_ENABLED) {
      test.info().annotations.push({
        type: 'NOT VERIFIED',
        description:
          'E2E_BFF_WEB_SESSION is not true: this run did not use a BFF-mode portal build.',
      });
      return;
    }

    const apiRequests: Request[] = [];
    const providerRequests: string[] = [];
    page.on('request', (request) => {
      const url = request.url();
      if (/\/api\/v1\//.test(url)) apiRequests.push(request);
      if (/supabase\.(co|in)/.test(url)) providerRequests.push(url);
    });
    await page.route('**/api/v1/auth/web-session/login', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            principal: {
              userId: '00000000-0000-4000-8000-000000000001',
              tenantId: null,
              role: 'teacher',
              mustChangePassword: false,
            },
            csrfToken: CSRF_CANARY,
          },
        }),
      }),
    );
    await page.route(/\/api\/v1\/(?!auth\/web-session\/login)/, (route) =>
      route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }),
    );

    await page.goto('/auth');
    await page.locator('#email-login').fill('staff@example.test');
    await page.locator('#password').fill(PASSWORD_CANARY);
    await page.locator('button[type="submit"]').click();
    await page.waitForResponse('**/api/v1/auth/web-session/login');

    const state = await readBrowserState(page);
    expect(sweepBrowserStateForCanaries(state, CANARIES)).toEqual([]);
    // The HttpOnly session cookie is never visible to script.
    expect(sessionCookieVisibleToScript(state.cookies)).toBe(false);
    // No provider token path: nothing sent to the provider, no Bearer to the API.
    expect(providerRequests).toEqual([]);
    for (const request of apiRequests) {
      expect(await request.headerValue('authorization')).toBeNull();
    }
  });
});
