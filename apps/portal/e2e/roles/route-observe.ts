import { expect, type Page, type Request } from '@playwright/test';
import { type LocalEnv } from '../seed/local-env';
import { unexplainedErrors, type Observed, type Tolerance } from './bugs';
import { getLocal } from './support';

/**
 * What the per-role route journeys see on a page: failed calls to every LOCAL
 * origin the harness talks to, console noise, and the text of the page's own
 * content region (never the sidebar, the header or the breadcrumb).
 */

/**
 * Console noise that is not the app under test. Deliberately narrow: only
 * browser/dev-tooling lines and four React development-build warning classes
 * (they do not exist in production bundles). Every other `Warning:` line is
 * kept, and every failed local request is recorded with its URL by the response
 * listener below.
 */
const IGNORED_CONSOLE = [
  /favicon/i,
  /\[vite\]/i,
  /Download the React DevTools/i,
  /^Warning: validateDOMNesting/,
  /^Warning: Each child in a list should have a unique "key"/,
  /^Warning: React does not recognize the/,
  /^Warning: forwardRef render functions accept exactly two parameters/,
];

/**
 * HTTP statuses >= 400 that a route may legitimately cause. Everything else from a local origin fails the
 * route test. Each entry names the request (method + path) and why the status is expected; an entry is never
 * a wildcard over a whole origin. Keep it empty of anything that is really a product bug: those are pinned in
 * bugs.ts (CTO ruling R1) instead.
 */
export type ExpectedHttp = { method: string; path: RegExp; status: number; why: string };
export const EXPECTED_HTTP: ExpectedHttp[] = [
  // Browsers ask for /favicon.ico on their own; the dev server has none.
  { method: 'GET', path: /^\/favicon/i, status: 404, why: 'the browser requests a favicon the dev server does not serve' },
];

/** Every origin the harness allows itself to talk to: the portal, the backend and the local Supabase API. */
export const localOrigins = (local: LocalEnv): string[] =>
  [...new Set([local.portalUrl, local.backendUrl, local.apiUrl].map((u) => new URL(u).origin))];

const isExpected = (method: string, pathname: string, status: number): boolean =>
  EXPECTED_HTTP.some((e) => e.method === method && e.status === status && e.path.test(pathname));

/**
 * The error line of a response, or undefined when it is fine: not a failure, not a local origin, or an
 * expected status. The portal's own origin is written as a bare path (the /api proxy), any other local origin
 * with its origin in front so that a failing backend or Supabase call can be told apart.
 */
export function httpFailure(local: LocalEnv, method: string, rawUrl: string, status: number): string | undefined {
  const url = new URL(rawUrl);
  if (status < 400 || !localOrigins(local).includes(url.origin)) return undefined;
  if (isExpected(method, url.pathname, status)) return undefined;
  const where = url.origin === new URL(local.portalUrl).origin ? '' : url.origin;
  return `HTTP ${status} ${method} ${where}${url.pathname}`;
}

/** True when no local request is in flight and nothing happened for `quietMs`. */
export const isQuiet = (inflight: number, lastActivityAt: number, now: number, quietMs: number): boolean =>
  inflight === 0 && now - lastActivityAt >= quietMs;

export type RouteTracker = {
  errors: string[];
  /** Local requests currently in flight. */
  inflight: () => number;
  /** Method and URL of each request still in flight, for the log line when traffic never goes quiet. */
  inflightUrls: () => string[];
  lastActivityAt: () => number;
};

export function trackConsoleErrors(page: Page): RouteTracker {
  const local = getLocal();
  const origins = localOrigins(local);
  const errors: string[] = [];
  const pending = new Set<Request>();
  let last = Date.now();
  const touch = (): void => { last = Date.now(); };
  const isLocal = (rawUrl: string): boolean => origins.includes(new URL(rawUrl).origin);

  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    // Chromium's generic line carries no URL in its text; its location does. A LOCAL failure is recorded by
    // the response / requestfailed listeners below (with method and status), so only that line is dropped.
    // A failed resource of any other origin (a CDN, a font host) stays visible.
    if (/^Failed to load resource/.test(text) && isLocal(msg.location().url || 'about:blank')) return;
    if (!IGNORED_CONSOLE.some((re) => re.test(text))) errors.push(`${text.slice(0, 300)} ${/^Failed to load resource/.test(text) ? msg.location().url : ''}`.trim());
  });
  page.on('request', (req) => { if (isLocal(req.url())) { pending.add(req); touch(); } });
  page.on('requestfinished', (req) => { pending.delete(req); touch(); });
  // A document navigation cancels the old document's requests without a requestfailed/requestfinished event;
  // left in the set they would keep the route from ever going quiet.
  page.on('framenavigated', (frame) => { if (frame === page.mainFrame()) { pending.clear(); touch(); } });
  page.on('requestfailed', (req) => {
    pending.delete(req);
    touch();
    // ERR_ABORTED is the browser cancelling a request itself (navigation, unmounted fetch): not a failed call.
    if (isLocal(req.url()) && req.failure()?.errorText !== 'net::ERR_ABORTED') {
      errors.push(`request failed ${req.method()} ${req.url()}: ${req.failure()?.errorText ?? 'unknown'}`);
    }
  });
  page.on('response', (res) => {
    touch();
    const failure = httpFailure(local, res.request().method(), res.url(), res.status());
    if (failure) errors.push(failure);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message.slice(0, 300)}`));
  return { errors, inflight: () => pending.size, inflightUrls: () => [...pending].map((r) => `${r.method()} ${r.url()}`), lastActivityAt: () => last };
}

export type RouteSpec = {
  path: string;
  /** Text only this page renders in its content region (its own title). Never a sidebar label or the header name. */
  text: RegExp;
  /** A seeded record value (invoice number, student name, ...) that only this page lists. */
  data?: RegExp;
};

/** The innermost <main>: the layout may nest one, and the sidebar and header sit outside it. */
export const MAIN = 'main:not(:has(main))';

/** Text of the content region without navigation (the breadcrumb is a <nav> inside it). '' while there is none. */
export async function mainContentText(page: Page): Promise<string> {
  const main = page.locator(MAIN).first();
  if ((await main.count()) === 0) return '';
  return main.evaluate((el) => {
    const clone = el.cloneNode(true) as Element;
    clone.querySelectorAll('nav, [role="navigation"], [aria-label="Breadcrumb"]').forEach((n) => n.remove());
    return clone.textContent ?? '';
  }, undefined, { timeout: 5_000 });
}

/** Wait until the page's local traffic is quiet. Best effort, but a timeout is logged, never swallowed. */
async function settle(page: Page, tracker: RouteTracker, path: string): Promise<void> {
  const quietMs = 1_500;
  const deadline = Date.now() + 20_000;
  while (!isQuiet(tracker.inflight(), tracker.lastActivityAt(), Date.now(), quietMs)) {
    if (Date.now() > deadline) {
      console.warn(`[roles] ${path}: local traffic did not go quiet in 20s (${tracker.inflight()} in flight: ${tracker.inflightUrls().join(', ')}); asserting anyway`);
      return;
    }
    await page.waitForTimeout(250);
  }
}

/**
 * Load an allowed route and report what was seen, AFTER the route settled:
 * networkidle, content, then a quiet window with no local request in flight,
 * so a data call that fails late is part of the observation. Makes no
 * pass/fail judgement, so a pinned known bug can be recognised first.
 */
export async function observeRoute(page: Page, tracker: RouteTracker, route: RouteSpec): Promise<Observed> {
  tracker.errors.length = 0;
  await page.goto(route.path, { waitUntil: 'domcontentloaded' });
  // Pages that poll or hold a socket never go idle: log it and keep going, the assertions still run.
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch((error: unknown) => {
    console.warn(`[roles] ${route.path}: networkidle not reached (${error instanceof Error ? error.message.split('\n')[0] : String(error)}); asserting anyway`);
  });
  await expect
    .poll(
      async () =>
        (await page.locator('body').innerText())
          .replace(/BrightPath|Loading[.…]*|Skip to main content/gi, '')
          .trim().length,
      { timeout: 40_000, message: `${route.path} rendered no content` },
    )
    .toBeGreaterThan(40);
  await settle(page, tracker, route.path);
  return { text: await page.locator('body').innerText(), errors: [...tracker.errors] };
}

/**
 * An allowed route renders: stays on the URL, no error boundary, a heading
 * and the route's own text/data INSIDE its content region, no failed local
 * request, no console errors. A `tolerance` (a pinned known bug that is
 * present right now) excuses exactly what the bug causes and nothing else:
 * the other assertions still run and can fail the test for real.
 */
export async function assertRouteRenders(
  page: Page, observed: Observed, route: RouteSpec, tolerance?: Tolerance,
): Promise<void> {
  expect(new URL(page.url()).pathname, `${route.path} must not redirect away`).toBe(route.path);
  if (!tolerance?.crashPage) await expect(page.getByText('Something went wrong')).toHaveCount(0);
  await expect(page.locator(tolerance?.crashPage ? 'main, [role="main"], #root' : MAIN).first()).toBeVisible();
  if (!tolerance?.crashPage) {
    // A page with no heading in its content region is a blank shell or an error state, never "renders data".
    await expect(page.locator(MAIN).first().getByRole('heading').first(), `${route.path} has no heading in its content region`).toBeVisible();
    await expect.poll(() => mainContentText(page), { message: `${route.path} content region lacks ${route.text}` }).toMatch(route.text);
    if (route.data) await expect.poll(() => mainContentText(page), { message: `${route.path} content region lacks the seeded record ${route.data}` }).toMatch(route.data);
  }
  expect(unexplainedErrors(observed.errors ?? [], tolerance), `failed requests or console errors on ${route.path}`).toEqual([]);
}
