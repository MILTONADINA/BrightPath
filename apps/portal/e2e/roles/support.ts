import { expect, type APIRequestContext, type Page } from '@playwright/test';
import {
  accountFor,
  readAccounts,
  type Account,
  type AccountsFile,
  type TenantKey,
  type TestRole,
} from '../seed/accounts';
import { resolveLocalEnv } from '../seed/local-env';

/**
 * Shared helpers for the per-role journeys. Sessions: this tree still uses
 * the legacy browser Supabase session (supabase-js in the browser), not the
 * ADR-005 NestJS BFF, so login is the real /auth form and API checks use a
 * bearer token obtained from the same local Auth server.
 */
export const local = resolveLocalEnv();
export const data: AccountsFile = readAccounts();
export const acct = (tenant: TenantKey, role: TestRole): Account => accountFor(data, tenant, role);

export async function tokenFor(request: APIRequestContext, account: Account): Promise<string> {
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
  const res = await request.fetch(`${local.backendUrl}/api/v1${route}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    data: body,
  });
  return { status: res.status(), text: await res.text() };
}

/** Console errors that come from the browser/dev tooling rather than the app under test. */
const IGNORED_CONSOLE = [
  /favicon/i,
  /\[vite\]/i,
  /Download the React DevTools/i,
  // React development-build warnings do not exist in production bundles.
  /^Warning: /,
  // Chromium emits this generic line for every failed fetch; the failing URL is
  // recorded separately from the response listener below.
  /^Failed to load resource/,
];

export function trackConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (!IGNORED_CONSOLE.some((re) => re.test(text))) errors.push(`${text.slice(0, 300)}`);
  });
  page.on('response', (res) => {
    const url = new URL(res.url());
    if (res.status() >= 400 && url.pathname.startsWith('/api/')) {
      errors.push(`HTTP ${res.status()} ${res.request().method()} ${url.pathname}`);
    }
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message.slice(0, 300)}`));
  return errors;
}

export type RouteSpec = { path: string; text?: RegExp };

/** An allowed route renders: stays on the URL, no error boundary, real content, no console errors. */
export async function expectRouteRenders(page: Page, errors: string[], route: RouteSpec): Promise<void> {
  errors.length = 0;
  await page.goto(route.path, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => undefined);
  // Lazy route chunks can take a while on the dev server; poll rather than guess a delay.
  await expect
    .poll(
      async () =>
        (await page.locator('body').innerText())
          .replace(/BrightPath|Loading[.…]*|Skip to main content/gi, '')
          .trim().length,
      {
        timeout: 40_000,
        message: `${route.path} rendered no content`,
      },
    )
    .toBeGreaterThan(40);
  expect(new URL(page.url()).pathname, `${route.path} must not redirect away`).toBe(route.path);
  await expect(page.getByText('Something went wrong')).toHaveCount(0);
  const main = page.locator('main, [role="main"], #root').first();
  await expect(main).toBeVisible();
  if (route.text) await expect(page.locator('body')).toContainText(route.text);
  expect(errors, `console errors on ${route.path}`).toEqual([]);
}

/** Logout through the UI session API and prove Back shows nothing protected. */
export async function logoutAndAssertCleared(page: Page, protectedPath: string): Promise<void> {
  await page.goto(protectedPath, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => undefined);
  // Sidebar item "Logout" (all roles) or header menu "Sign Out".
  const control = page.getByText(/^(logout|sign out)$/i).first();
  if (!(await control.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: /account|profile|user|menu|^[A-Z]{2,3}$/i }).first().click().catch(() => undefined);
  }
  await control.click();
  await page.waitForURL((url) => url.pathname === '/' || url.pathname.startsWith('/auth'), { timeout: 20_000 });
  const stored = await page.evaluate(() =>
    Object.keys(localStorage).filter((k) => /^sb-|supabase|auth-token/i.test(k) && localStorage.getItem(k)),
  );
  expect(stored, 'auth storage keys left after logout').toEqual([]);
  await page.goBack().catch(() => undefined);
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(3000);
  // Some roles are redirected to /auth, others are left on a loading shell at the old URL;
  // either way no seeded record (every seeded name/email contains "E2E"/"e2e") may be on screen.
  await expect(page.locator('body')).not.toContainText(/e2e/i);
  const stillStored = await page.evaluate(() =>
    Object.keys(localStorage).filter((k) => /^sb-|supabase|auth-token/i.test(k) && localStorage.getItem(k)),
  );
  expect(stillStored, 'Back must not restore auth storage').toEqual([]);
}
