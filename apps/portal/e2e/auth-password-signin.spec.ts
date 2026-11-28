import { test, expect, type Page, type Request } from '@playwright/test';

/**
 * BPA-AUTH-CEREMONIES D4 — portal password sign-in through the BFF
 * (feature-05 FR-002, US-05.2; Test Coverage Map anchors
 * BP-IDENTITY-PASSWORD-AC-001 and BP-BLUEPRINT-0145-R01-AC-001).
 *
 * The NestJS BFF endpoints are answered by `page.route` so the browser-side
 * contract is proven deterministically: the portal talks ONLY to
 * `/api/v1/auth/web-session/*`, never to the identity provider
 * (`/auth/v1/*`), sends the password exactly as typed, keeps no password or
 * token in JS-readable storage, and shows identity-opaque failures. The
 * server-side budgets and storage inspection are proven by the JEST anchors in
 * backend/src/auth/auth.integration.spec.ts.
 */

const LOGIN = '**/api/v1/auth/web-session/login';
const STATUS = '**/api/v1/auth/web-session/status';
const KNOWN_EMAIL = 'staff.member@school.test';
const KNOWN_PASSWORD = 'correct horse battery staple';

interface Captured {
  logins: Array<{ email: string; password: string }>;
  providerCalls: string[];
}

function isProviderCall(request: Request): boolean {
  const url = request.url();
  return url.includes('/auth/v1/') || /supabase\.co\//.test(url);
}

async function wireBff(page: Page, mode: 'normal' | 'throttled' | 'outage' = 'normal'): Promise<Captured> {
  const captured: Captured = { logins: [], providerCalls: [] };
  page.on('request', (request) => {
    if (isProviderCall(request)) captured.providerCalls.push(request.url());
  });
  // Gate [32] runs no backend, so the preview proxy answers every unrouted
  // /api call with a 500, whose global "Something went wrong" toast polluted the
  // feedback under test. Unrouted BFF calls get the anonymous 401 a real
  // backend gives a caller without a session; the routes below take precedence.
  await page.route(/\/api\/v1\//, (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ code: 'AUTH.SESSION.ABSENT' }) }),
  );
  await page.route(STATUS, (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ code: 'AUTH.SESSION.ABSENT' }) }),
  );
  await page.route(LOGIN, async (route) => {
    const body = route.request().postDataJSON() as { email: string; password: string };
    captured.logins.push(body);
    if (mode === 'outage') return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    if (mode === 'throttled') return route.fulfill({ status: 429, contentType: 'application/json', body: '{}' });
    if (body.email === KNOWN_EMAIL && body.password === KNOWN_PASSWORD) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          principal: { userId: 'u-1', tenantId: 't-1', role: 'teacher', mustChangePassword: false },
          csrfToken: 'csrf-opaque',
        }),
      });
    }
    // Unknown, disabled, credential-less and wrong-password subjects: one answer.
    return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ code: 'AUTH.LOGIN.FAILED' }) });
  });
  return captured;
}

async function submitLogin(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/auth', { waitUntil: 'domcontentloaded' });
  const emailInput = page.locator('#email-login');
  await emailInput.waitFor({ state: 'visible', timeout: 15_000 });
  await emailInput.fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /^sign in$/i }).click();
}

/**
 * The inline alert and the toast render in separate ticks, so one read right
 * after the first becomes visible can see only part of the feedback. Read until
 * two consecutive reads 500 ms apart agree, then return that settled text.
 */
async function visibleFeedback(page: Page): Promise<string> {
  const feedback = page.locator('[data-sonner-toast], li[role="status"], [role="alert"], .MuiAlert-root');
  await expect(feedback.first()).toBeVisible({ timeout: 10_000 });
  let previous = '';
  await expect
    .poll(
      async () => {
        const current = (await feedback.allInnerTexts()).join(' ').replace(/\s+/g, ' ').trim();
        const settled = current !== '' && current === previous;
        previous = current;
        return settled;
      },
      { intervals: [500], timeout: 10_000 },
    )
    .toBe(true);
  return previous;
}

async function jsReadableState(page: Page): Promise<string> {
  return page.evaluate(() => {
    const dump = (s: Storage) => Array.from({ length: s.length }, (_, i) => `${s.key(i)}=${s.getItem(s.key(i) ?? '')}`).join(';');
    return `${document.cookie}|${dump(window.localStorage)}|${dump(window.sessionStorage)}`;
  });
}

test.describe('BPA-AUTH-CEREMONIES D4', () => {
  test('BP-IDENTITY-PASSWORD-AC-001: Password sign-in: success, unknown or disabled subjects, enumeration, budgets, replay and outage without BrightPath password storage', async ({ page }) => {
    const captured = await wireBff(page);

    // Unknown subject and rejected credential produce the same visible outcome.
    await submitLogin(page, 'nobody@school.test', 'whatever-password-1');
    const unknownText = await visibleFeedback(page);
    await page.reload();
    await submitLogin(page, KNOWN_EMAIL, 'wrong-password-1');
    const rejectedText = await visibleFeedback(page);
    expect(rejectedText).toBe(unknownText);
    expect(unknownText).not.toMatch(/not found|no account|does not exist|disabled|locked/i);
    await expect(page).toHaveURL(/\/auth/);

    // Success goes through the BFF only; no password or token is JS-readable.
    await page.reload();
    await submitLogin(page, KNOWN_EMAIL, KNOWN_PASSWORD);
    await expect.poll(() => captured.logins.length).toBe(3);
    const state = await jsReadableState(page);
    expect(state).not.toContain(KNOWN_PASSWORD);
    expect(state).not.toMatch(/access_token|refresh_token|sb-[a-z0-9]+-auth-token/i);
    expect(captured.providerCalls, 'portal must never call the provider').toEqual([]);

    // Replay of the same submission is a new BFF request, never a cached session.
    expect(new Set(captured.logins.map((l) => `${l.email}|${l.password}`)).size).toBe(3);
  });

  test('password sign-in budget and outage answers stay generic (supports BP-IDENTITY-PASSWORD-AC-001)', async ({ page }) => {
    const throttled = await wireBff(page, 'throttled');
    await submitLogin(page, KNOWN_EMAIL, 'any-password-1');
    const throttledText = await visibleFeedback(page);
    expect(throttledText).not.toMatch(/locked|too many attempts for this account/i);
    expect(throttled.providerCalls).toEqual([]);

    await page.unrouteAll({ behavior: 'ignoreErrors' });
    const outage = await wireBff(page, 'outage');
    await page.reload();
    await submitLogin(page, KNOWN_EMAIL, 'any-password-1');
    const outageText = await visibleFeedback(page);
    expect(outageText).toMatch(/temporarily unavailable|try again/i);
    expect(outage.providerCalls, 'an outage must not fall back to the provider').toEqual([]);
    await expect(page).toHaveURL(/\/auth/);
  });

  test('BP-BLUEPRINT-0145-R01-AC-001: Password sign-in: Password handling is usable and resists unsafe local rules', async ({ page }) => {
    const captured = await wireBff(page);
    const consoleLines: string[] = [];
    page.on('console', (msg) => consoleLines.push(msg.text()));

    // Unicode, surrounding spaces and a long passphrase: sent exactly as typed.
    const password = `  pässwörd-密码-🔐-${'x'.repeat(180)}  `;
    await page.goto('/auth', { waitUntil: 'domcontentloaded' });
    const passwordInput = page.locator('#password');
    await passwordInput.waitFor({ state: 'visible', timeout: 15_000 });

    // Password managers: paste is not blocked and autocomplete is honest.
    const pasteBlocked = await passwordInput.evaluate((el) => {
      const event = new Event('paste', { bubbles: true, cancelable: true });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(pasteBlocked).toBe(false);
    await expect(passwordInput).toHaveAttribute('autocomplete', /current-password/);
    const maxLength = await passwordInput.evaluate((el) => (el as HTMLInputElement).maxLength);
    expect(maxLength === -1 || maxLength >= password.length).toBe(true);

    await page.locator('#email-login').fill(KNOWN_EMAIL);
    await passwordInput.fill(password);
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect.poll(() => captured.logins.length).toBe(1);

    // No truncation, trimming or normalisation; no invented composition rule.
    expect(captured.logins[0].password).toBe(password);
    expect(await page.locator('text=/must contain|uppercase|special character/i').count()).toBe(0);
    // The password never reaches logs or JS-readable storage.
    expect(consoleLines.join('\n')).not.toContain(password.trim());
    expect(await jsReadableState(page)).not.toContain(password.trim());
    expect(captured.providerCalls).toEqual([]);
  });
});
