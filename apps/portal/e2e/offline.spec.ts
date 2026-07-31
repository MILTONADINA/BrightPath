import { test, expect, type Page } from '@playwright/test';
import {
  decideOfflineCoverage,
  NO_SERVICE_WORKER_MESSAGE,
} from './offline-service-worker-policy';

const SERVICE_WORKER_DISCOVERY_MS = 3_000;
const SERVICE_WORKER_READY_MS = 10_000;
const SERVICE_WORKER_REQUIRED =
  process.env.E2E_REQUIRE_SERVICE_WORKER === 'true';

async function waitForServiceWorkerRegistration(page: Page): Promise<boolean> {
  return page.evaluate(async (timeoutMs) => {
    if (!('serviceWorker' in navigator)) return false;

    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (await navigator.serviceWorker.getRegistration('/')) return true;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    return Boolean(await navigator.serviceWorker.getRegistration('/'));
  }, SERVICE_WORKER_DISCOVERY_MS);
}

test.describe('Offline Capabilities', () => {
  test('loads the cached app shell when offline', async ({ page, context }) => {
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
      test.skip(true, NO_SERVICE_WORKER_MESSAGE);
      return;
    }

    const worker = await page.evaluate(async (timeoutMs) => {
      const timeout = new Promise<never>((_, reject) => {
        setTimeout(
          () => reject(new Error('Service worker did not become active in time')),
          timeoutMs,
        );
      });
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        timeout,
      ]);
      if (!registration.active) {
        throw new Error('Service worker registration has no active worker');
      }
      return {
        scopePath: new URL(registration.scope).pathname,
        scriptPath: new URL(registration.active.scriptURL).pathname,
      };
    }, SERVICE_WORKER_READY_MS);

    // Only the generated production worker represents the deployed PWA. The
    // legacy /service-worker.js asset must not make this test look covered.
    expect(worker).toEqual({ scopePath: '/', scriptPath: '/sw.js' });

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
      await expect(page).toHaveTitle(/BrightPath/);
    } finally {
      await context.setOffline(false);
    }
  });
});
