import { test, expect, type Page } from '@playwright/test';
import {
  decideOfflineCoverage,
  NO_SERVICE_WORKER_MESSAGE,
} from './offline-service-worker-policy';

const SERVICE_WORKER_DISCOVERY_MS = 3_000;
const SERVICE_WORKER_READY_MS = 30_000;
const SERVICE_WORKER_REQUIRED =
  process.env.E2E_REQUIRE_SERVICE_WORKER === 'true';

async function waitForServiceWorkerRegistration(page: Page): Promise<boolean> {
  try {
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            if (!('serviceWorker' in navigator)) return false;
            return Boolean(await navigator.serviceWorker.getRegistration('/'));
          }),
        {
          message: 'the app should register a service worker',
          timeout: SERVICE_WORKER_DISCOVERY_MS,
        },
      )
      .toBe(true);
    return true;
  } catch {
    return false;
  }
}

test.describe('Offline Capabilities', () => {
  test('loads the cached app shell when offline', async ({ page, context }) => {
    test.setTimeout(60_000);

    // Opt into the app's service-worker test mode and clear any persisted
    // emergency kill switch left by a previous browser session.
    await page.goto('/?playwright=true&sw=on', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', { name: 'BrightPath', exact: true }),
    ).toBeVisible();

    const registrationFound = await waitForServiceWorkerRegistration(page);
    const coverageDecision = decideOfflineCoverage(
      registrationFound,
      SERVICE_WORKER_REQUIRED,
    );
    if (coverageDecision === 'skip') {
      test.info().annotations.push({
        type: 'not-verified',
        description: NO_SERVICE_WORKER_MESSAGE,
      });
      // skip-ledger: audit-S1
      test.skip(true, NO_SERVICE_WORKER_MESSAGE);
      return;
    }

    // Poll from the Playwright process instead of racing a page timer. A cold
    // install can keep the renderer busy while Workbox fills its cache, which
    // made the in-page timeout itself unreliable.
    // Only the generated production worker (/sw.js) represents the deployed PWA.
    // The legacy /service-worker.js was removed (INV-SEC-047).
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            const registration =
              await navigator.serviceWorker.getRegistration('/');
            if (!registration?.active) return null;
            return {
              scopePath: new URL(registration.scope).pathname,
              scriptPath: new URL(registration.active.scriptURL).pathname,
            };
          }),
        {
          message: 'the generated service worker should become active',
          timeout: SERVICE_WORKER_READY_MS,
        },
      )
      .toEqual({ scopePath: '/', scriptPath: '/sw.js' });

    const missingCachedShellAssets = await page.evaluate(async () => {
      const sameOriginAssets = [
        '/index.html',
        ...Array.from(
          document.querySelectorAll<HTMLScriptElement>('script[src]'),
          (script) => script.src,
        ),
        ...Array.from(
          document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'),
          (stylesheet) => stylesheet.href,
        ),
      ].filter((asset) => new URL(asset, location.href).origin === location.origin);

      const missing: string[] = [];
      for (const asset of sameOriginAssets) {
        const response = await caches.match(asset, { ignoreSearch: true });
        if (!response) missing.push(new URL(asset, location.href).pathname);
      }
      return missing;
    });
    expect(
      missingCachedShellAssets,
      'the worker must cache the HTML, scripts, and styles needed by the shell',
    ).toEqual([]);

    // The first page can install a worker without being controlled by it.
    // Reload online once, then prove /sw.js owns the page before going offline.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            navigator.serviceWorker.controller
              ? new URL(navigator.serviceWorker.controller.scriptURL).pathname
              : null,
          ),
        {
          message: 'the app page should be controlled by /sw.js',
          timeout: SERVICE_WORKER_READY_MS,
        },
      )
      .toBe('/sw.js');

    await context.setOffline(true);
    try {
      const offlineResponse = await page.reload({
        waitUntil: 'domcontentloaded',
      });
      expect(offlineResponse, 'offline navigation should return a response').not
        .toBeNull();
      expect(
        offlineResponse!.fromServiceWorker(),
        'offline navigation must be served by the service worker',
      ).toBe(true);
      expect(offlineResponse!.status()).toBe(200);
      await expect(
        page.getByRole('heading', { name: 'BrightPath', exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', {
          name: /Set up my school — create your school account/i,
        }),
      ).toBeVisible();
      await expect(page).toHaveTitle(/BrightPath/);
    } finally {
      await context.setOffline(false);
    }
  });
});
