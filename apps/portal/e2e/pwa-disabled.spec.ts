import { test, expect } from '@playwright/test';

// INV-CONTRACT-019 inverse (FIRST_SCHOOL_PORTAL_V1 section 6, PWA mode off).
// Runs against the production preview build (E2E_SERVE_BUILD=true).
// main.tsx unregisters any worker an older build left behind, so the final
// registration count cannot show that a build tried to register one. The first
// check therefore records every ServiceWorkerContainer.register call, installed
// before any page script runs; the end-state count is asserted as well.

test('the production portal never calls serviceWorker.register', async ({ page }) => {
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

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#root')).not.toBeEmpty({ timeout: 30_000 });

  const calls = await page.evaluate(
    () => (window as Window & { __swRegisterCalls?: string[] }).__swRegisterCalls ?? [],
  );
  expect(calls).toEqual([]);

  const registrations = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 0;
    return (await navigator.serviceWorker.getRegistrations()).length;
  });
  expect(registrations).toBe(0);
});

test('/sw.js is not served as a JavaScript service worker', async ({ page }) => {
  const response = await page.request.get('/sw.js');
  const contentType = response.headers()['content-type'] ?? '';
  expect(contentType).not.toMatch(/javascript/i);
});
