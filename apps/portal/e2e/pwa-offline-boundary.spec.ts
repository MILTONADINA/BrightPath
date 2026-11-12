import { test, expect, type Page } from '@playwright/test';
import {
  cacheInventoryViolations,
  CUSTODY_KEY_PREFIX,
  isSignedPrivateUrl,
  PWA_ADMITTED_JOURNEYS,
  pwaModeEnabled,
} from '../src/lib/offline/portal-offline-custody';
import { LEGACY_SW_CACHE_NAMES } from '../src/lib/legacy-sw-cache-purge';

// Feature 27 US-27.3 / FR-009 / FR-010 / FR-011 (BP-PWA-OFFLINE-BOUNDARY-AC-001).
// FIRST_SCHOOL_PORTAL_V1 admits no PWA journey (O-27-2), so the approved
// IndexedDB projection/intent set is empty and the proof is "nothing retained":
// a fresh profile registers no worker, an old-profile registration and the
// legacy stores are removed within one visit, Cache Storage and IndexedDB hold
// no business data, and a signed private URL is absent from every inventory.
// Run against the production preview build (E2E_SERVE_BUILD=true), like
// pwa-disabled.spec.ts.

const JOURNEY_NAME =
  'journey: BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent';
const ACCEPTANCE_NAME =
  'acceptance: BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent';

/** Any same-origin script works as an old-profile worker; it only has to register. */
const OLD_WORKER_SCRIPT = '/sw-cleanup.js';
const SEEDED_TOKEN = 'Bearer seeded-legacy-provider-token';
const SIGNED_URL = '/storage/v1/object/sign/learner-files/report.pdf?token=seeded-signature';
const BUSINESS_URL = '/api/v1/students?page=1';
const LEGACY_DB = 'offline-queue';
const LEGACY_LOCK_KEY = 'brightpath:offline-sync-lock:attendance';
const ONE_VISIT_MS = 15_000;

interface Inventory {
  registrations: number;
  databases: string[];
  cacheUrls: string[];
  custodyKeys: string[];
  legacyLocalKeys: string[];
}

/** Records every ServiceWorkerContainer.register call before any page script runs. */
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

async function registerCalls(page: Page): Promise<string[]> {
  return page.evaluate(
    () => (window as Window & { __swRegisterCalls?: string[] }).__swRegisterCalls ?? [],
  );
}

/** Local QA inventory dump (Observability: support tooling); reads only, uploads nothing. */
async function inventory(page: Page): Promise<Inventory> {
  return page.evaluate(
    async ({ custodyPrefix }) => {
      const registrations =
        'serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : 0;
      const databases =
        typeof indexedDB.databases === 'function'
          ? (await indexedDB.databases()).map((db) => db.name ?? '').filter(Boolean)
          : [];
      const cacheUrls: string[] = [];
      if ('caches' in window) {
        for (const name of await caches.keys()) {
          const cache = await caches.open(name);
          for (const request of await cache.keys()) cacheUrls.push(request.url);
        }
      }
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i) ?? '');
      return {
        registrations,
        databases,
        cacheUrls,
        custodyKeys: keys.filter((k) => k.startsWith(custodyPrefix)),
        legacyLocalKeys: keys.filter((k) => k.startsWith('brightpath:offline-sync-lock:')),
      };
    },
    { custodyPrefix: CUSTODY_KEY_PREFIX },
  );
}

/**
 * Seeds the state an older build left behind, from a static same-origin
 * document so no portal start-up code runs first: a registered worker, the
 * legacy runtime cache holding an authenticated response and a signed URL,
 * the removed queue's database with a header-bearing entry, a sync-lock key
 * and an unapproved custody draft.
 */
async function seedOldProfile(page: Page): Promise<void> {
  await page.goto('/robots.txt');
  await page.evaluate(
    async ({ script, cacheName, signedUrl, businessUrl, token, db, lockKey, custodyKey }) => {
      const registration = await navigator.serviceWorker.register(script, { scope: '/' });
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(resolve, 5_000)),
      ]);
      if (!registration) throw new Error('old-profile registration failed');

      const cache = await caches.open(cacheName);
      await cache.put(businessUrl, new Response('{"data":[{"full_name":"Seeded Learner"}]}'));
      await cache.put(signedUrl, new Response('%PDF-seeded'));

      await new Promise<void>((resolve, reject) => {
        const open = indexedDB.open(db, 1);
        open.onupgradeneeded = () => open.result.createObjectStore('requests', { autoIncrement: true });
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('requests', 'readwrite');
          tx.objectStore('requests').add({
            url: businessUrl,
            method: 'POST',
            headers: { Authorization: token },
            body: '{"full_name":"Seeded Learner"}',
          });
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      });

      localStorage.setItem(lockKey, 'seeded');
      localStorage.setItem(custodyKey, '{"fields":{"full_name":"Seeded Learner"}}');
    },
    {
      script: OLD_WORKER_SCRIPT,
      cacheName: LEGACY_SW_CACHE_NAMES[1],
      signedUrl: SIGNED_URL,
      businessUrl: BUSINESS_URL,
      token: SEEDED_TOKEN,
      db: LEGACY_DB,
      lockKey: LEGACY_LOCK_KEY,
      custodyKey: `${CUSTODY_KEY_PREFIX}legacy-workflow:p-old:t-old:o-old`,
    },
  );
  const seeded = await inventory(page);
  expect(seeded.registrations, 'the old-profile worker must be installed before the visit').toBe(1);
  expect(seeded.databases).toContain(LEGACY_DB);
  expect(seeded.cacheUrls.some((u) => u.includes('/storage/v1/object/sign/'))).toBe(true);
}

/** One portal visit; returns the requests that carried the seeded provider token. */
async function visitPortalOnce(page: Page): Promise<string[]> {
  const replayed: string[] = [];
  page.on('request', (request) => {
    const auth = request.headers()['authorization'] ?? '';
    if (auth.includes('seeded-legacy-provider-token')) replayed.push(`${request.method()} ${request.url()}`);
  });
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#root')).not.toBeEmpty({ timeout: 30_000 });
  return replayed;
}

async function expectNothingRetained(page: Page): Promise<void> {
  await expect
    .poll(async () => (await inventory(page)).registrations, {
      message: 'every service worker is unregistered within one visit',
      timeout: ONE_VISIT_MS,
    })
    .toBe(0);
  await expect
    .poll(async () => (await inventory(page)).databases, {
      message: 'IndexedDB holds no database: no journey is admitted, so no projection or intent store exists',
      timeout: ONE_VISIT_MS,
    })
    .toEqual([]);
  await expect
    .poll(async () => (await inventory(page)).cacheUrls, {
      message: 'Cache Storage holds nothing while PWA mode is off',
      timeout: ONE_VISIT_MS,
    })
    .toEqual([]);

  const final = await inventory(page);
  expect(final.custodyKeys, 'no unapproved custody draft survives').toEqual([]);
  expect(final.legacyLocalKeys, 'the removed queue leaves no localStorage key').toEqual([]);
  expect(final.cacheUrls.filter(isSignedPrivateUrl)).toEqual([]);
  expect(cacheInventoryViolations(final.cacheUrls)).toEqual([]);
}

test.describe('US-27.3 PWA offline boundary (release 1: PWA mode off)', () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(90_000);
    // Release 1 admits no PWA journey; if a profile ever admits one, this spec
    // must be extended with that journey's exact projection/intent stores.
    expect(PWA_ADMITTED_JOURNEYS).toEqual([]);
    expect(pwaModeEnabled()).toBe(false);
    await recordRegisterCalls(page);
  });

  test(JOURNEY_NAME, async ({ page }) => {
    // A fresh profile: the visitor opens the portal, unrelated routes and a
    // signed private file URL, then the inventory is dumped.
    const replayed = await visitPortalOnce(page);
    for (const route of ['/login', '/admin/offline-packs']) {
      await page.goto(route, { waitUntil: 'load' });
    }
    await page.evaluate(async (signedUrl) => {
      await fetch(signedUrl, { credentials: 'omit' }).catch(() => undefined);
    }, SIGNED_URL);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#root')).not.toBeEmpty({ timeout: 30_000 });

    expect(await registerCalls(page), 'a fresh profile registers no service worker').toEqual([]);
    expect(replayed).toEqual([]);
    await expectNothingRetained(page);
  });

  test(ACCEPTANCE_NAME, async ({ page }) => {
    // An old-profile registration and the legacy stores exist before the visit.
    await seedOldProfile(page);
    const replayed = await visitPortalOnce(page);

    await expectNothingRetained(page);
    expect(replayed, 'queued entries are purged without being sent').toEqual([]);
    // The recorder is per document: the seeding call happened on robots.txt,
    // so the portal document itself must show no register call.
    expect(await registerCalls(page), 'the portal visit registers no service worker').toEqual([]);
  });
});
