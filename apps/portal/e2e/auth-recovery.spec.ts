import { test, expect, type Page, type Request, type Route } from '@playwright/test';

/**
 * BPA-AUTH-CEREMONIES D4 — portal recovery through the BFF
 * (feature-05 FR-003, US-05.3; Test Coverage Map anchors
 * BP-IDENTITY-RECOVERY-AC-001, BP-BLUEPRINT-0116-R01-AC-001,
 * BP-BLUEPRINT-0146-R01-AC-001 and BP-BLUEPRINT-0147-R01-AC-001).
 *
 * The NestJS BFF endpoints are answered by `page.route`, which proves the
 * browser-side contract: requests go only to `/api/v1/auth/recovery/*`, never
 * to the provider (`/auth/v1/*`); the confirmation is identical for existing
 * and non-existing accounts; refusals are generic; a lost completion response
 * is retried with the SAME intent and Idempotency-Key; and success ends in a
 * forced re-login. Server-side single-use, binding and budget behaviour is
 * proven by backend/src/auth/auth.integration.spec.ts.
 */

const REQUEST = '**/api/v1/auth/recovery/request';
const COMPLETE = '**/api/v1/auth/recovery/complete';
const STATUS = '**/api/v1/auth/web-session/status';
const TOKEN = 'A'.repeat(43);
const NEW_PASSWORD = 'a fresh long passphrase 2026';

interface Captured {
  requests: Array<{ email: string }>;
  completes: Array<{ body: Record<string, unknown>; idempotencyKey: string | undefined }>;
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
  await page.route(STATUS, (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }),
  );
  await page.route(REQUEST, async (route) => {
    captured.requests.push(route.request().postDataJSON() as { email: string });
    // Identity-opaque: the same 202 whether or not the mailbox has an account.
    await route.fulfill({ status: 202, contentType: 'application/json', body: '{}' });
  });
  await page.route(COMPLETE, async (route) => {
    captured.completes.push({
      body: route.request().postDataJSON() as Record<string, unknown>,
      idempotencyKey: route.request().headers()['idempotency-key'],
    });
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
  const feedback = page.locator('[data-sonner-toast], li[role="status"], [role="alert"], .MuiAlert-root');
  await expect(feedback.first()).toBeVisible({ timeout: 10_000 });
  return (await feedback.allInnerTexts()).join(' ').replace(/\s+/g, ' ').trim();
}

async function submitNewPassword(page: Page): Promise<void> {
  await page.locator('#new-password').fill(NEW_PASSWORD);
  await page.locator('#confirm-password').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: /reset password|save|set password/i }).first().click();
}

async function landOnLink(page: Page, token = TOKEN): Promise<void> {
  await page.goto(`/reset-password?token=${token}&purpose=recovery`, { waitUntil: 'domcontentloaded' });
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
    // from the address bar so it cannot leak through history or referrers.
    await landOnLink(page);
    await expect.poll(() => new URL(page.url()).search.includes('token=')).toBe(false);
    await submitNewPassword(page);
    await expect.poll(() => captured.completes.length).toBe(1);
    expect(captured.providerCalls, 'portal must never call the provider').toEqual([]);
  });

  test('BP-BLUEPRINT-0116-R01-AC-001: Recovery: Failed ceremonies have explicit safe recovery', async ({ page }) => {
    const answers = [refused(404), refused(410), refused(403), refused(503)];
    const captured = await wire(page, async (route, attempt) => answers[attempt - 1](route));

    // Malformed link: deterministic refusal without any server call.
    await page.goto('/reset-password?token=short&purpose=recovery', { waitUntil: 'domcontentloaded' });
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
        body: JSON.stringify({ reauthentication_required: true }),
      });
    });

    await landOnLink(page);
    await submitNewPassword(page);
    await expect.poll(() => captured.completes.length).toBe(1);
    // The user retries the same action: same intent, same Idempotency-Key,
    // so the server reconciles rotation, revocation and audit exactly once.
    await submitNewPassword(page);
    await expect.poll(() => captured.completes.length).toBe(2);
    const [first, second] = captured.completes;
    expect(first.idempotencyKey).toBeTruthy();
    expect(second.idempotencyKey).toBe(first.idempotencyKey);
    expect(second.body.intent_id).toBe(first.body.intent_id);
    expect(second.body.new_password).toBe(NEW_PASSWORD);

    // Success forces a fresh sign-in; the browser holds no session or token.
    await expect(page).toHaveURL(/\/auth/, { timeout: 10_000 });
    const state = await page.evaluate(() => `${document.cookie}|${JSON.stringify(localStorage)}|${JSON.stringify(sessionStorage)}`);
    expect(state).not.toContain(NEW_PASSWORD);
    expect(state).not.toContain(TOKEN);
    expect(captured.providerCalls).toEqual([]);
  });
});
