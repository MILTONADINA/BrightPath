import { expect, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';
import {
  accountFor,
  readAccounts,
  type Account,
  type AccountsFile,
  type TenantKey,
  type TestRole,
} from '../seed/accounts';
import { resolveLocalEnv, type LocalEnv } from '../seed/local-env';
import type { Observed } from './bugs';

/**
 * Shared helpers for the per-role journeys. Sessions: this tree still uses
 * the legacy browser Supabase session (supabase-js in the browser), not the
 * ADR-005 NestJS BFF, so login is the real /auth form and API checks use a
 * bearer token obtained from the same local Auth server.
 *
 * Environment and accounts are resolved lazily so that merely loading the
 * specs (`playwright test --list`) needs neither the local stack nor a seeded
 * accounts file.
 */
let cachedLocal: LocalEnv | undefined;
let cachedData: AccountsFile | undefined;
export const getLocal = (): LocalEnv => (cachedLocal ??= resolveLocalEnv());
export const getData = (): AccountsFile => (cachedData ??= readAccounts());
export const acct = (tenant: TenantKey, role: TestRole): Account => accountFor(getData(), tenant, role);

export async function tokenFor(request: APIRequestContext, account: Account): Promise<string> {
  const local = getLocal();
  const res = await request.post(`${local.apiUrl}/auth/v1/token?grant_type=password`, {
    headers: { apikey: local.anonKey },
    data: { email: account.email, password: account.password },
  });
  expect(res.status(), `token for ${account.key}`).toBe(200);
  return ((await res.json()) as { access_token: string }).access_token;
}

export async function loginViaPortal(page: Page, account: Account): Promise<void> {
  await page.goto('/auth', { waitUntil: 'domcontentloaded' });
  const email = page.locator('#email-login, input[name="email"]').first();
  await email.waitFor({ timeout: 20_000 });
  await email.fill(account.email);
  await page.locator('#password, input[type="password"]').first().fill(account.password);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'), { timeout: 45_000 });
}

export type ApiOutcome = { status: number; text: string };

export async function call(
  request: APIRequestContext,
  token: string,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  route: string,
  body?: unknown,
): Promise<ApiOutcome> {
  const res = await request.fetch(`${getLocal().backendUrl}/api/v1${route}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    data: body,
  });
  return { status: res.status(), text: await res.text() };
}

/**
 * Console noise that is not the app under test. Deliberately narrow: only
 * browser/dev-tooling lines and three React development-build warning classes
 * (they do not exist in production bundles). Every other `Warning:` line is
 * kept, and every failed resource is recorded with its URL by the response
 * listener below.
 */
const IGNORED_CONSOLE = [
  /favicon/i,
  /\[vite\]/i,
  /Download the React DevTools/i,
  /^Warning: validateDOMNesting/,
  /^Warning: Each child in a list should have a unique "key"/,
  /^Warning: React does not recognize the/,
];

export function trackConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    // Chromium's generic line carries no URL; the response listener records it.
    if (/^Failed to load resource/.test(text)) return;
    if (!IGNORED_CONSOLE.some((re) => re.test(text))) errors.push(`${text.slice(0, 300)}`);
  });
  page.on('response', (res) => {
    const url = new URL(res.url());
    // Same-origin failures only: API calls (via the /api proxy) and missing assets alike.
    if (url.origin !== new URL(getLocal().portalUrl).origin) return;
    if (res.status() >= 400 && !/favicon/i.test(url.pathname)) {
      errors.push(`HTTP ${res.status()} ${res.request().method()} ${url.pathname}`);
    }
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message.slice(0, 300)}`));
  return errors;
}

export type RouteSpec = { path: string; text?: RegExp };

/**
 * Load an allowed route and report what was seen. Waits for real content
 * (lazy chunks are slow on the dev server) but makes no pass/fail judgement,
 * so a pinned known bug can be recognised from the observation first.
 */
export async function observeRoute(page: Page, errors: string[], route: RouteSpec): Promise<Observed> {
  errors.length = 0;
  await page.goto(route.path, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 20_000 });
  await expect
    .poll(
      async () =>
        (await page.locator('body').innerText())
          .replace(/BrightPath|Loading[.…]*|Skip to main content/gi, '')
          .trim().length,
      { timeout: 40_000, message: `${route.path} rendered no content` },
    )
    .toBeGreaterThan(40);
  return { text: await page.locator('body').innerText(), errors: [...errors] };
}

/** An allowed route renders: stays on the URL, no error boundary, a heading, expected text, no console errors. */
export async function assertRouteRenders(page: Page, observed: Observed, route: RouteSpec): Promise<void> {
  expect(new URL(page.url()).pathname, `${route.path} must not redirect away`).toBe(route.path);
  await expect(page.getByText('Something went wrong')).toHaveCount(0);
  await expect(page.locator('main, [role="main"], #root').first()).toBeVisible();
  // A page with no heading is a blank shell or an error state, never "renders data".
  await expect(page.getByRole('heading').first(), `${route.path} has no heading`).toBeVisible();
  if (route.text) await expect(page.locator('body')).toContainText(route.text);
  expect(observed.errors, `console errors on ${route.path}`).toEqual([]);
}

const AUTH_KEY = /^sb-|supabase|auth-token/i;

/** Auth material left in localStorage, sessionStorage or cookies. */
export async function leftoverAuthState(page: Page, context: BrowserContext): Promise<string[]> {
  const stored = await page.evaluate((source) => {
    const re = new RegExp(source, 'i');
    const hits: string[] = [];
    for (const [name, area] of [['local', localStorage], ['session', sessionStorage]] as const) {
      for (const key of Object.keys(area)) if (re.test(key) && area.getItem(key)) hits.push(`${name}:${key}`);
    }
    return hits;
  }, AUTH_KEY.source);
  const cookies = (await context.cookies()).filter((c) => AUTH_KEY.test(c.name) && c.value).map((c) => `cookie:${c.name}`);
  return [...stored, ...cookies];
}

/**
 * Log out through the UI and prove Back shows nothing protected. Every wait is
 * an assertion with a timeout: nothing is swallowed and nothing is a fixed sleep.
 */
export async function logoutAndAssertCleared(page: Page, protectedPath: string, protectedText?: RegExp): Promise<void> {
  const context = page.context();
  await page.goto(protectedPath, { waitUntil: 'domcontentloaded' });
  // Sidebar item "Logout" (all roles) or header menu "Sign Out".
  const control = page.getByText(/^(logout|sign out)$/i).first();
  const menu = page.getByRole('button', { name: /account|profile|user|menu|^[A-Z]{2,3}$/i }).first();
  await expect(control.or(menu), 'no logout control or account menu').toBeVisible({ timeout: 30_000 });
  if (!(await control.isVisible())) await menu.click();
  await control.click();
  await page.waitForURL((url) => url.pathname === '/' || url.pathname.startsWith('/auth'), { timeout: 20_000 });
  expect(await leftoverAuthState(page, context), 'auth state left after logout').toEqual([]);

  await page.goBack();
  await page.waitForLoadState('domcontentloaded');
  // Back lands on a redirect target or a loading shell at the old URL. Either way
  // it must show SOMETHING (a blank page proves nothing) and nothing protected.
  await expect
    .poll(async () => (await page.locator('body').innerText()).trim().length, { timeout: 20_000, message: 'Back left a blank page' })
    .toBeGreaterThan(0);
  // Every seeded name/email contains "E2E"/"e2e".
  await expect(page.locator('body')).not.toContainText(/e2e/i);
  if (protectedText) await expect(page.locator('body')).not.toContainText(protectedText);
  expect(await leftoverAuthState(page, context), 'Back must not restore auth state').toEqual([]);
}
