import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { startPortalPolicyBuildServer } from '../../../scripts/check-portal-csp.mjs';

// INV-CONTRACT-019 inverse (FIRST_SCHOOL_PORTAL_V1 section 6, PWA mode off).
// Runs against the production preview build (E2E_SERVE_BUILD=true).
// main.tsx unregisters any worker an older build left behind, so the final
// registration count cannot show that a build tried to register one. The first
// check therefore records every ServiceWorkerContainer.register call, installed
// before any page script runs; the end-state count is asserted as well.

test('the production portal never calls serviceWorker.register', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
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

  expect(process.env.E2E_SERVE_BUILD).toBe('true');
  const server = await startPortalPolicyBuildServer(
    fileURLToPath(new URL('../dist', import.meta.url))
  );
  try {
    const response = await page.goto(server.origin, { waitUntil: 'load' });
    await expect(page.locator('#root')).not.toBeEmpty({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: /sign in/i }).first()).toBeVisible();

    const calls = await page.evaluate(
      () => (window as Window & { __swRegisterCalls?: string[] }).__swRegisterCalls ?? []
    );
    expect(calls).toEqual([]);

    const registrations = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return 0;
      return (await navigator.serviceWorker.getRegistrations()).length;
    });
    expect(registrations).toBe(0);
    await verifyProductionPolicy(page, response?.headers() ?? {}, errors);
  } finally {
    await server.close();
  }
});

test('/sw.js is not served as a JavaScript service worker', async ({ page, context }) => {
  const response = await page.request.get('/sw.js');
  const contentType = response.headers()['content-type'] ?? '';
  expect(contentType).not.toMatch(/javascript/i);
  expect(process.env.E2E_SERVE_BUILD).toBe('true');
  const server = await startPortalPolicyBuildServer(
    fileURLToPath(new URL('../dist', import.meta.url))
  );
  try {
    await verifyNoOfflineCustody(page, context, server.origin);
  } finally {
    await server.close();
  }
});

// INV-SEC-002, feature 79 FR-009/FR-011: Vite preview is not the CDN header
// owner. Separately serve these SAME production bytes with the actual canonical
// header inventory. This is local build conformance, never a deployed receipt.
async function verifyProductionPolicy(
  page: Page,
  headers: Record<string, string>,
  errors: string[]
) {
  const script = headers['content-security-policy']?.match(/(?:^|;)\s*script-src\s+([^;]+)/)?.[1];
  expect(script).toBe("'self' https://js.stripe.com");
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['content-security-policy-report-only']).toContain("script-src 'self';");
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(await page.locator('script:not([src])').count()).toBe(0);
  expect(errors).toEqual([]);
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'document.documentElement.dataset.n08Injected = "executed"';
    document.body.append(script);
  });
  await expect(page.locator('html')).not.toHaveAttribute('data-n08-injected');
}

// INV-CONTRACT-019 inverse, INV-SEC-047, feature 27 FR-010/FR-011.
// Seed a stale signed-URL cache with synthetic bytes, then run the REAL
// startup purge. No fake worker or application response is installed.
async function verifyNoOfflineCustody(page: Page, context: BrowserContext, origin: string) {
  await page.goto(origin);
  await expect(page.getByRole('button', { name: /sign in/i }).first()).toBeVisible();
  await page.evaluate(async () => {
    const cache = await caches.open('n08-stale-private');
    await cache.put('/storage/v1/object/sign/private?token=synthetic', new Response('synthetic'));
  });
  await page.reload();
  await expect(page.getByRole('button', { name: /sign in/i }).first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => caches.keys())).toEqual([]);
  expect(
    await page.evaluate(() =>
      navigator.serviceWorker.getRegistrations().then((rows) => rows.length)
    )
  ).toBe(0);
  expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
  const writes: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET') writes.push(request.method());
  });
  await context.setOffline(true);
  expect(
    await page.evaluate(async () => {
      try {
        await fetch('/api/v1/n08-synthetic', { method: 'POST', body: 'synthetic' });
        return 'unexpected-success';
      } catch {
        return 'offline-refused';
      }
    })
  ).toBe('offline-refused');
  const beforeReconnect = writes.length;
  await context.setOffline(false);
  await page.reload({ waitUntil: 'networkidle' });
  expect(writes).toHaveLength(beforeReconnect);
  expect(await page.evaluate(() => caches.keys())).toEqual([]);
}
