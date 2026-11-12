/**
 * FR-016 (BP-PRODUCT-ANALYTICS-001) / US-04.9 on the public marketing surface:
 * optional product analytics stay disabled. Public pages load without any
 * analytics, tag-manager, session-replay or other third-party tracking request,
 * set no tracking cookie or storage key, and expose no tracking global.
 *
 * Test names follow the feature 04 Test Coverage Map anchors:
 * describe("BPA-ADMISSIONS D4") + it("<AC id>: <scenario title>").
 */
import { test, expect, type Page } from '@playwright/test';
import { normalizeApiBaseUrl } from '../src/lib/constants';

const PUBLIC_PAGES = ['/', '/features', '/pricing', '/contact', '/privacy', '/terms'] as const;

/** Known analytics, replay and tag hosts or paths; any match is a violation. */
const TRACKER =
  /posthog|i\.posthog\.com|google-analytics|googletagmanager|gtag\/js|doubleclick|analytics\.google|segment\.(?:io|com)|cdn\.segment|plausible|hotjar|mixpanel|amplitude|heap(?:analytics)?\.|fullstory|clarity\.ms|facebook\.net|connect\.facebook|tiktok|snap\.licdn|sentry|datadoghq|newrelic|logrocket|_vercel\/insights|_vercel\/speed-insights|vitals\.vercel/i;

/** Cookie and storage names written by common analytics SDKs. */
const TRACKING_KEY = /^(?:ph_|_ga|_gid|_gat|ajs_|mp_|amp_|_hj|_fbp|_clck|_clsk|__utm|_pk_|plausible|sentry)/i;

const TRACKING_GLOBALS = [
  'posthog', 'gtag', 'dataLayer', 'ga', 'analytics', 'mixpanel', 'amplitude',
  'plausible', 'hj', 'fbq', 'clarity', 'heap', 'Sentry', 'LogRocket', 'va', 'si',
] as const;

/** Every request the page makes, split into third-party and tracker hits. */
function watch(page: Page, firstParty: readonly string[]) {
  const thirdParty: string[] = [];
  const trackers: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    if (/^(?:data|blob|about):/.test(url)) return;
    if (!firstParty.includes(new URL(url).origin)) thirdParty.push(`${request.method()} ${url}`);
    if (TRACKER.test(url)) trackers.push(`${request.method()} ${url}`);
  });
  return { thirdParty, trackers };
}

test.describe('BPA-ADMISSIONS D4', () => {
  test('BP-ANALYTICS-EVENT-AC-001: Product analytics control: disabled or withdrawn analytics emits nothing and never changes an outcome', async ({ page, context, baseURL }) => {
    const origin = new URL(baseURL ?? 'http://127.0.0.1:3000').origin;
    // The configured BrightPath API origin is first party (the CSP already
    // permits it); anything else is third party.
    const apiOrigin = new URL(normalizeApiBaseUrl(process.env.NEXT_PUBLIC_API_URL)).origin;
    const seen = watch(page, [origin, apiOrigin]);

    for (const path of PUBLIC_PAGES) {
      // Page outcome is unaffected: every public page still renders.
      const response = await page.goto(path);
      expect(response?.status(), `${path} renders`).toBe(200);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('h1, h2, [class*="MuiTypography"]').first()).toBeVisible();

      // No analytics script tag is emitted into the document.
      const scriptSources = await page.locator('script[src]').evaluateAll((scripts) =>
        scripts.map((s) => (s as HTMLScriptElement).src),
      );
      expect(scriptSources.filter((src) => TRACKER.test(src)), `${path} tracker scripts`).toEqual([]);
      expect(
        scriptSources.filter((src) => new URL(src).origin !== origin),
        `${path} third-party scripts`,
      ).toEqual([]);

      // No tracking global is defined.
      const globals = await page.evaluate(
        (names) => names.filter((name) => (window as unknown as Record<string, unknown>)[name] !== undefined),
        [...TRACKING_GLOBALS],
      );
      expect(globals, `${path} tracking globals`).toEqual([]);

      // No tracking key is written to local or session storage.
      const storageKeys = await page.evaluate(() => [
        ...Object.keys(window.localStorage),
        ...Object.keys(window.sessionStorage),
      ]);
      expect(storageKeys.filter((key) => TRACKING_KEY.test(key)), `${path} tracking storage`).toEqual([]);
    }

    // Offline (withdrawn connectivity) changes nothing either: no queued replay
    // fires when the page comes back online.
    await context.setOffline(true);
    await context.setOffline(false);
    await page.reload();
    await page.waitForLoadState('networkidle');

    expect(seen.trackers).toEqual([]);
    expect(seen.thirdParty).toEqual([]);

    const cookies = await context.cookies();
    expect(cookies.filter((cookie) => TRACKING_KEY.test(cookie.name)).map((c) => c.name)).toEqual([]);
  });
});
