/**
 * BPA-AUTH-CEREMONIES D4 portal journeys for provider-owned TOTP MFA
 * (FR-004, US-05.4, FR-011). Four anchors from the feature 05 Test Coverage
 * Map. The identity provider is external, so the BFF MFA routes are answered
 * by deterministic route fulfilment while every browser request is recorded:
 * the assertions are about what the browser sends, shows, stores and logs.
 *
 * Runs only with a dedicated admin test principal (E2E_ADMIN_* via
 * auth.fixture). Without one the journey is reported NOT VERIFIED, never green.
 */
import type { Page, Request, Route } from '@playwright/test';
import { authRequirements, expect, forgetSession, test } from './auth.fixture';

const SECRET = 'E2ECANARYSECRETBASE32XYZ';
const OTPAUTH = `otpauth://totp/BrightPath:e2e-admin?secret=${SECRET}&issuer=BrightPath`;
const MFA_ROUTE = '**/api/v1/auth/mfa/*';

interface Recorded {
  requests: Request[];
  console: string[];
}

function ok(route: Route, data: unknown) {
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'Cache-Control': 'no-store' },
    body: JSON.stringify({ success: true, data }),
  });
}

async function provider(page: Page, opts: { dropFirstRemove?: boolean } = {}) {
  let factor = 0;
  let removeSeen = 0;
  await page.route(MFA_ROUTE, async (route) => {
    const action = new URL(route.request().url()).pathname.split('/').pop();
    if (action === 'enroll') {
      factor += 1;
      return ok(route, { factor_id: `e2e-factor-${factor}`, otpauth_uri: OTPAUTH });
    }
    if (action === 'challenge') return ok(route, { status: 'verified', reauthentication_required: false });
    if (action === 'replace') return ok(route, { status: 'replaced', reauthentication_required: true });
    if (action === 'remove') {
      removeSeen += 1;
      if (opts.dropFirstRemove && removeSeen === 1) return route.abort('connectionreset');
      return ok(route, { status: 'removed', reauthentication_required: true });
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'RELEASE.OPERATION.DISABLED' } }) });
  });
}

function record(page: Page): Recorded {
  const rec: Recorded = { requests: [], console: [] };
  page.on('request', (r) => rec.requests.push(r));
  page.on('console', (m) => rec.console.push(m.text()));
  return rec;
}

async function enrol(page: Page, name: string) {
  await page.getByLabel(/Authenticator name/i).fill(name);
  await page.getByRole('button', { name: /Set up (the replacement )?authenticator/i }).click();
  await expect(page.getByText(/Scan this code with your authenticator app/i)).toBeVisible();
  await page.getByLabel(/6-digit code/i).fill('123456');
  await page.getByRole('button', { name: /Verify code/i }).click();
}

async function storageText(page: Page): Promise<string> {
  return page.evaluate(() => JSON.stringify({ l: { ...localStorage }, s: { ...sessionStorage }, c: document.cookie }));
}

test.describe('BPA-AUTH-CEREMONIES D4', () => {
  // skip-ledger: auth-S1
  test.skip(!authRequirements.admin.available, authRequirements.admin.notVerified);

  test('BP-IDENTITY-MFA-AC-001: MFA factor: factor material stays out of logs; replay, downgrade, loss and removal revoke elevation', async ({ adminPage: page }) => {
    const rec = record(page);
    await provider(page);
    await page.goto('/security/mfa');
    await enrol(page, 'Work phone');
    await expect(page.getByText('1 of 2 authenticators set up')).toBeVisible();

    // Shown once: after verification neither the key nor the URI remains.
    await expect(page.locator('body')).not.toContainText(SECRET.slice(0, 8));
    expect(await page.content()).not.toContain('otpauth://');
    expect(await storageText(page)).not.toContain(SECRET);
    expect(rec.console.join('\n')).not.toContain(SECRET);
    for (const r of rec.requests) expect(r.url()).not.toContain(SECRET);

    const mfa = rec.requests.filter((r) => r.url().includes('/api/v1/auth/mfa/'));
    expect(mfa.length).toBeGreaterThanOrEqual(2);
    for (const r of mfa) {
      const headers = await r.allHeaders();
      expect(headers.authorization).toBeUndefined();
      expect(headers['x-idempotency-key']).toMatch(/^intent:/);
      expect(r.postDataJSON().intent_id).toBe(headers['x-idempotency-key']);
    }
  });

  test('BP-BLUEPRINT-0101-R03-AC-001: MFA factor: Provider credentials and browser ceremony orchestration have distinct owners', async ({ adminPage: page }) => {
    const rec = record(page);
    await provider(page);
    await page.goto('/security/mfa');
    await enrol(page, 'Work phone');
    await expect(page.getByText('1 of 2 authenticators set up')).toBeVisible();

    const origin = new URL(page.url()).origin;
    // The browser never talks to the identity provider's factor API directly.
    expect(rec.requests.filter((r) => /\/auth\/v1\/factors/.test(r.url()))).toHaveLength(0);
    for (const r of rec.requests.filter((x) => x.url().includes('/auth/mfa/'))) {
      expect(new URL(r.url()).origin).toBe(origin);
    }
    // No passkey or WebAuthn factor is offered alongside TOTP.
    await expect(page.getByRole('button', { name: /passkey|security key|webauthn/i })).toHaveCount(0);
  });

  test('BP-BLUEPRINT-0149-R01-AC-001: MFA factor: Factor loss cannot silently downgrade assurance', async ({ adminPage: page }) => {
    const rec = record(page);
    await provider(page);
    await page.goto('/security/mfa');

    await expect(page.getByRole('button', { name: /sms|text message|email/i })).toHaveCount(0);
    await expect(page.getByText(/Use your second device or app/)).toBeVisible();
    await expect(page.getByText(/verify you out of band/)).toBeVisible();

    await enrol(page, 'Work phone');
    await expect(page.getByText('1 of 2 authenticators set up')).toBeVisible();
    const enrolBody = rec.requests.find((r) => r.url().endsWith('/auth/mfa/enroll'))?.postDataJSON();
    expect(enrolBody?.factor_type).toBe('totp');

    // A refused weaker factor is explained, never replaced by another channel.
    await page.unroute(MFA_ROUTE);
    await page.route(MFA_ROUTE, (route) =>
      route.fulfill({ status: 422, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'AUTH.MFA.FALLBACK_DENIED' } }) }),
    );
    await page.getByLabel(/Authenticator name/i).fill('Second');
    await page.getByRole('button', { name: /Set up authenticator app/i }).click();
    await expect(page.getByRole('alert').filter({ hasText: /Only an authenticator app can be used/ })).toBeVisible();
  });

  // A factor removal signs the browser out ("every session has ended"), so this journey signs in for itself and
  // then drops the administrator's shared session: the next journey signs in fresh instead of restoring an ended one.
  test.describe('factor removal ends the browser session', () => {
    test.use({ freshSignIn: true });

    test('BP-BLUEPRINT-0150-R01-AC-001: MFA factor: Factor changes bind fresh intent to the current principal/session', async ({ adminPage: page }) => {
      const rec = record(page);
      await provider(page, { dropFirstRemove: true });
      await page.goto('/security/mfa');
      await enrol(page, 'Work phone');
      await enrol(page, 'Backup tablet');
      await expect(page.getByText(/Both authenticators are set up/)).toBeVisible();

      const remove = async () => {
        await page.getByRole('button', { name: 'Remove Work phone' }).click();
        await page.getByRole('dialog').getByRole('button', { name: /Remove and sign out/i }).click();
      };
      await remove();
      await expect(page.getByRole('alert').filter({ hasText: /could not confirm/i })).toBeVisible();
      await remove();
      await expect(page.getByText(/every session has ended/i)).toBeVisible();

      const removes = rec.requests.filter((r) => r.url().endsWith('/auth/mfa/remove'));
      expect(removes).toHaveLength(2);
      const keys = await Promise.all(removes.map(async (r) => (await r.allHeaders())['x-idempotency-key']));
      expect(keys[0]).toBe(keys[1]); // the lost response is retried with the same intent

      const enrolKeys = await Promise.all(
        rec.requests.filter((r) => r.url().endsWith('/auth/mfa/enroll')).map(async (r) => (await r.allHeaders())['x-idempotency-key']),
      );
      expect(new Set(enrolKeys).size).toBe(enrolKeys.length); // each new factor change is a fresh intent

      // The signed-out session is gone; the shared administrator session must not be offered to the next journey.
      forgetSession('admin');
    });
  });
});
