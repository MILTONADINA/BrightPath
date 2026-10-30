import { expect, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';
import {
  accountFor,
  listOnlyAccounts,
  readAccounts,
  type Account,
  type AccountsFile,
  type TenantKey,
  type TestRole,
} from '../seed/accounts';
import { assertLocalHost, resolveLocalEnv, type LocalEnv } from '../seed/local-env';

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
// `--list` only enumerates tests: no seeded file is needed (or trusted) for that.
export const getData = (): AccountsFile => (cachedData ??= process.argv.includes('--list') ? listOnlyAccounts() : readAccounts());
export const acct = (tenant: TenantKey, role: TestRole | 'seeder'): Account => accountFor(getData(), tenant, role);

export async function tokenFor(request: APIRequestContext, account: Account): Promise<string> {
  const local = getLocal();
  assertLocalHost('Auth API', local.apiUrl);
  // maxRedirects: 0 (here and in call()): a 3xx must not carry the credentials off the validated host.
  const res = await request.post(`${local.apiUrl}/auth/v1/token?grant_type=password`, {
    maxRedirects: 0,
    headers: { apikey: local.anonKey },
    data: { email: account.email, password: account.password },
  });
  expect(res.status(), `token for ${account.key}`).toBe(200);
  return ((await res.json()) as { access_token: string }).access_token;
}

export async function loginViaPortal(page: Page, account: Account): Promise<void> {
  await page.goto('/auth', { waitUntil: 'domcontentloaded' });
  const email = page.locator('#email-login, input[name="email"]').first();
  // The first role pays for the dev server's cold dependency optimisation.
  await email.waitFor({ timeout: 90_000 });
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
  headers: Record<string, string> = {},
): Promise<ApiOutcome> {
  const { backendUrl } = getLocal();
  assertLocalHost('Backend', backendUrl);
  const res = await request.fetch(`${backendUrl}/api/v1${route}`, {
    method,
    maxRedirects: 0,
    headers: { Authorization: `Bearer ${token}`, ...headers },
    data: body,
  });
  return { status: res.status(), text: await res.text() };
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

const SESSION_STORAGE_KEY = /^sb-.*-auth-token$/;

/** The access token the portal keeps in localStorage (legacy browser session, see the header). */
async function storedAccessToken(page: Page): Promise<string | undefined> {
  return page.evaluate((source) => {
    const re = new RegExp(source);
    for (const key of Object.keys(localStorage)) {
      if (!re.test(key)) continue;
      try {
        const token = (JSON.parse(localStorage.getItem(key) ?? 'null') as { access_token?: unknown } | null)?.access_token;
        if (typeof token === 'string') return token;
      } catch {
        // not JSON: not a session entry
      }
    }
    return undefined;
  }, SESSION_STORAGE_KEY.source);
}

/**
 * Log out through the UI, prove the Auth SERVER revoked the session (the old
 * access token is refused, not merely forgotten by the browser) and prove Back
 * shows nothing protected. Every wait is an assertion with a timeout: nothing
 * is swallowed and nothing is a fixed sleep.
 */
export async function logoutAndAssertCleared(page: Page, protectedPath: string, protectedText?: RegExp): Promise<void> {
  const context = page.context();
  await page.goto(protectedPath, { waitUntil: 'domcontentloaded' });
  // Sidebar item "Logout" (all roles) or header menu "Sign Out". By ROLE, not by text:
  // a dashboard may list an audit row whose text is just "logout" (admin does).
  const control = page.getByRole('button', { name: /^(logout|sign out)$/i }).or(page.getByRole('menuitem', { name: /^(logout|sign out)$/i })).first();
  // Initials avatar: two or three CAPITALS, matched case-sensitively (no `i` flag).
  const menu = page
    .getByRole('button', { name: /account|profile|user|menu/i })
    .or(page.getByRole('button', { name: /^[A-Z]{2,3}$/ }))
    .first();
  await expect(control.or(menu).first(), 'no logout control or account menu').toBeVisible({ timeout: 30_000 });
  // Back needs an entry to return to. A redirect or a repeated goto() REPLACES the entry, so the
  // history can be [about:blank, protectedPath]; logout then replaces that too and Back lands on
  // about:blank, proving nothing. Keep one protected entry behind the one logout replaces.
  await page.evaluate(() => { window.history.pushState(window.history.state, '', window.location.href); });
  const accessToken = await storedAccessToken(page);
  expect(accessToken, 'no stored session to revoke').toBeTruthy();
  if (!(await control.isVisible())) await menu.click();
  await control.click();
  await page.waitForURL((url) => url.pathname === '/' || url.pathname.startsWith('/auth'), { timeout: 20_000 });
  const local = getLocal();
  assertLocalHost('Auth API', local.apiUrl);
  const revoked = await context.request.get(`${local.apiUrl}/auth/v1/user`, {
    maxRedirects: 0,
    headers: { apikey: local.anonKey, Authorization: `Bearer ${accessToken}` },
  });
  expect([401, 403], 'the signed-out access token must be refused by the Auth server').toContain(revoked.status());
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
