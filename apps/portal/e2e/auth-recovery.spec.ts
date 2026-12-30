import { test, expect, type Page, type Request, type Route } from '@playwright/test';

/**
 * BPA-AUTH-CEREMONIES D4 — portal recovery through the BFF
 * (feature-05 FR-003, US-05.3; Test Coverage Map anchors
 * BP-IDENTITY-RECOVERY-AC-001, BP-BLUEPRINT-0116-R01-AC-001,
 * BP-BLUEPRINT-0146-R01-AC-001 and BP-BLUEPRINT-0147-R01-AC-001).
 *
 * The NestJS BFF ceremony endpoints are answered by `page.route`, which proves
 * the browser-side contract: requests go only to
 * `/api/v1/auth/web-session/recovery/start|complete`, never to the legacy
 * recovery controller and never to the provider (`/auth/v1/*`); the
 * confirmation is identical for existing and non-existing accounts; refusals
 * are generic; a lost completion response is retried once with the SAME
 * intent_id, which is the ceremony's replay key (these routes skip the header
 * idempotency interceptor); and success ends in a forced re-login. Server-side
 * single-use, binding and budget behaviour is proven by the backend ceremony
 * specs and by deploy/selfhost/staging-proofs/bff-recovery.test.mjs.
 */

const REQUEST = '**/api/v1/auth/web-session/recovery/start';
const COMPLETE = '**/api/v1/auth/web-session/recovery/complete';
const STATUS = '**/api/v1/auth/web-session/status';
const TOKEN = 'A'.repeat(43);
// Policy-complete: 12+ characters with upper and lower case, a digit and a symbol.
const NEW_PASSWORD = 'A fresh long passphrase 2026!';

interface Captured {
  requests: Array<{ email: string }>;
  completes: Array<{ body: Record<string, unknown> }>;
  providerCalls: string[];
}

function isProviderCall(request: Request): boolean {
  const url = request.url();
  return url.includes('/auth/v1/') || /supabase\.co\//.test(url);
}

async function wire(
  page: Page,
  complete: (route: Route, attempt: number) => Promise<void>,
): Promise<Captured> {
  const captured: Captured = { requests: [], completes: [], providerCalls: [] };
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
    route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }),
  );
  await page.route(REQUEST, async (route) => {
    captured.requests.push(route.request().postDataJSON() as { email: string });
    // Identity-opaque: the same 202 whether or not the mailbox has an account.
    await route.fulfill({ status: 202, contentType: 'application/json', body: '{}' });
  });
  await page.route(COMPLETE, async (route) => {
    captured.completes.push({ body: route.request().postDataJSON() as Record<string, unknown> });
    await complete(route, captured.completes.length);
  });
  return captured;
}

async function requestRecovery(page: Page, email: string): Promise<string> {
  await page.goto('/auth', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /forgot password/i }).click();
  const emailInput = page.locator('#reset-email');
  await emailInput.waitFor({ state: 'visible', timeout: 15_000 });
  await emailInput.fill(email);
  await page.getByRole('button', { name: /send reset link/i }).click();
  return settledFeedback(page);
}

/**
 * The inline alert and the toast render in separate ticks, so one read right
 * after the first becomes visible can see only part of the feedback. Read until
 * two consecutive reads 500 ms apart agree, then return that settled text.
 */
async function settledFeedback(page: Page): Promise<string> {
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

async function submitNewPassword(page: Page): Promise<void> {
  await page.locator('#new-password').fill(NEW_PASSWORD);
  await page.locator('#confirm-password').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: /reset password|save|set password/i }).first().click();
}

/** The emailed link carries the token in the URL fragment, never a query parameter. */
async function landOnLink(page: Page, token = TOKEN): Promise<void> {
  await page.goto(`/reset-password#token=${token}`, { waitUntil: 'domcontentloaded' });
}

const refused = (status: number) => (route: Route) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ code: 'AUTH.LINK.REFUSED' }) });

test.describe('BPA-AUTH-CEREMONIES D4', () => {
  test('BP-IDENTITY-RECOVERY-AC-001: Recovery: enumeration, stolen or replayed artifacts and competing recoveries expose no account', async ({ page }) => {
    const captured = await wire(page, async (route) => refused(400)(route));

    const existing = await requestRecovery(page, 'staff.member@school.test');
    await page.reload();
    const missing = await requestRecovery(page, 'nobody@school.test');
    expect(missing).toBe(existing);
    expect(existing).not.toMatch(/not found|no account|does not exist/i);
    // Only the mailbox is sent; the client never chooses the link target.
    expect(captured.requests.every((r) => Object.keys(r).join() === 'email')).toBe(true);

    // A stolen or replayed link token is refused generically and is removed
    // from the address bar (fragment included) so it cannot leak through
    // history or referrers.
    await landOnLink(page);
    await expect.poll(() => new URL(page.url()).hash.includes('token=')).toBe(false);
    await submitNewPassword(page);
    await expect.poll(() => captured.completes.length).toBe(1);
    expect(Object.keys(captured.completes[0].body).sort()).toEqual(['intent_id', 'new_password', 'token']);
    expect(captured.providerCalls, 'portal must never call the provider').toEqual([]);
  });

  test('BP-BLUEPRINT-0116-R01-AC-001: Recovery: Failed ceremonies have explicit safe recovery', async ({ page }) => {
    const answers = [refused(404), refused(410), refused(403), refused(503)];
    const captured = await wire(page, async (route, attempt) => answers[attempt - 1](route));

    // Malformed link: deterministic refusal without any server call.
    await landOnLink(page, 'short');
    await expect(page).toHaveURL(/\/auth/, { timeout: 10_000 });
    expect(captured.completes.length).toBe(0);

    // Disabled, expired, swapped-subject and outage answers: one request each,
    // a generic message, no silent transfer and no automatic retry loop.
    for (let i = 1; i <= answers.length; i += 1) {
      await landOnLink(page);
      await submitNewPassword(page);
      await expect.poll(() => captured.completes.length).toBe(i);
      await page.waitForTimeout(1_000);
      expect(captured.completes.length).toBe(i);
      const text = (await page.locator('body').innerText()).toLowerCase();
      expect(text).not.toMatch(/account .* (not found|belongs)|another user/);
    }
    expect(captured.providerCalls).toEqual([]);
  });

  test('BP-BLUEPRINT-0146-R01-AC-001: Recovery: Recovery cannot enumerate accounts or bind the wrong subject', async ({ page }) => {
    const captured = await wire(page, async (route) => refused(403)(route));

    const a = await requestRecovery(page, 'Staff.Member@School.test');
    await page.reload();
    const b = await requestRecovery(page, 'unknown.person@elsewhere.test');
    expect(b).toBe(a);

    // Completing a link from another browser or subject is denied before any
    // session exists: the portal stays signed out and on a public page.
    await landOnLink(page);
    await submitNewPassword(page);
    await expect.poll(() => captured.completes.length).toBe(1);
    await page.goto('/admin/dashboard');
    await page.waitForTimeout(2_000);
    expect(page.url()).not.toContain('/admin/dashboard');
    expect(captured.providerCalls).toEqual([]);
  });

  test('BP-BLUEPRINT-0147-R01-AC-001: Recovery: Password recovery produces a coherent session transition', async ({ page }) => {
    const captured = await wire(page, async (route, attempt) => {
      // The first completion response is lost in transit.
      if (attempt === 1) return route.abort('connectionreset');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Your password is set. Sign in with your new password.' }),
      });
    });

    await landOnLink(page);
    await submitNewPassword(page);
    // One click: the lost response is retried once with the SAME intent_id, so
    // the server reconciles rotation, revocation and audit exactly once.
    await expect.poll(() => captured.completes.length).toBe(2);
    const [first, second] = captured.completes;
    expect(first.body.intent_id).toBeTruthy();
    expect(second.body.intent_id).toBe(first.body.intent_id);
    expect(second.body.new_password).toBe(NEW_PASSWORD);
    expect(second.body.token).toBe(TOKEN);

    // Success forces a fresh sign-in; the browser holds no session or token.
    await expect(page).toHaveURL(/\/auth/, { timeout: 10_000 });
    const state = await page.evaluate(() => `${document.cookie}|${JSON.stringify(localStorage)}|${JSON.stringify(sessionStorage)}`);
    expect(state).not.toContain(NEW_PASSWORD);
    expect(state).not.toContain(TOKEN);
    expect(captured.providerCalls).toEqual([]);
  });
});
