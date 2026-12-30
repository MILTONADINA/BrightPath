import { expect, test, type Page, type Route } from '@playwright/test';

/**
 * Feature 40 FR-008 / FR-010 / US-40.2.
 *
 * The harness dialog talks to /api/v1/__ux-harness/effects/* through the real
 * `backendApi` transport; this spec plays the backend. It proves the portal
 * facet: the dialog shows the exact subject/amount/effect of one preview,
 * sends that preview's digest, treats 409 UX.CONFIRMATION.STALE as "review
 * again" with a fresh intent, offers no biometric or generic-label shortcut,
 * and the exact-literal destructive check works with the keyboard only. The
 * server-side recomputation is the D4 backend anchor
 * (idempotency.interceptor.spec.ts), not this file.
 */

const HARNESS = '/src/tests/ux/harness/ux-harness.html';
const D1 = '1'.repeat(64);
const D2 = '2'.repeat(64);

type Commit = { body: Record<string, unknown>; idempotencyKey: string | undefined };

function preview(version: 1 | 2) {
  return {
    subject_id: 'learner-2',
    subject_label: 'Amina',
    amount_minor: version === 1 ? '150000' : '175000',
    currency: 'KES',
    effect_kind: 'FEE_PAYMENT_REVERSAL',
    effect_label: 'Reverse payment',
    resource_version: `v${version}`,
    effect_digest: version === 1 ? D1 : D2,
    destructive_literal: 'REVERSE',
  };
}

async function playBackend(page: Page, onCommit: (c: Commit, route: Route, n: number) => Promise<void>) {
  const state = { version: 1 as 1 | 2, commits: [] as Commit[], previews: 0 };
  await page.route('**/api/v1/__ux-harness/effects/preview', async (route) => {
    state.previews += 1;
    await route.fulfill({ json: { success: true, data: preview(state.version) } });
  });
  await page.route('**/api/v1/__ux-harness/effects/commit', async (route) => {
    const c: Commit = {
      body: JSON.parse(route.request().postData() ?? '{}') as Record<string, unknown>,
      idempotencyKey: route.request().headers()['idempotency-key'],
    };
    state.commits.push(c);
    await onCommit(c, route, state.commits.length);
  });
  return state;
}

async function open(page: Page) {
  await page.goto(`${HARNESS}?scenario=effect-confirmation`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => (window as Window & { __uxHarnessReady?: string }).__uxHarnessReady === 'effect-confirmation');
  await page.getByTestId('ux-trigger').focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe('BPA-UX-ACCESSIBILITY D3', () => {
  // skip-ledger: audit-S1
  test.skip(process.env.E2E_SERVE_BUILD === 'true', 'NOT VERIFIED here: the UX harness is served only by the Vite dev server.');

  test('BP-UX-EFFECT-CONFIRMATION-AC-001: stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible', async ({ page }) => {
    let server!: Awaited<ReturnType<typeof playBackend>>;
    server = await playBackend(page, async (c, route, n) => {
      if (n === 1) {
        // The amount changed after the user reviewed it: the server recomputes the
        // digest, refuses with no effect and now projects version 2.
        server.version = 2;
        await route.fulfill({ status: 409, json: { success: false, error: { code: 'UX.CONFIRMATION.STALE', message: 'Confirmation is stale' } } });
        return;
      }
      const ok = c.body.confirmed_effect_digest === preview(server.version).effect_digest;
      await route.fulfill(
        ok
          ? { json: { success: true, data: { status: 'COMMITTED' } } }
          : { status: 409, json: { success: false, error: { code: 'UX.CONFIRMATION.STALE' } } },
      );
    });

    const dialog = await open(page);
    // Exact subject, amount and effect of the preview are on screen.
    await expect(dialog.locator('[data-ux-effect-subject]')).toHaveText('Amina');
    await expect(dialog.locator('[data-ux-effect-amount]')).toContainText('1,500.00');
    await expect(dialog.locator('[data-ux-effect-kind]')).toHaveText('Reverse payment');

    // No biometric or generic-label shortcut exists; the confirm control names the consequence.
    await expect(dialog.getByRole('button', { name: /fingerprint|biometric|face id|^ok$|^yes$/i })).toHaveCount(0);
    const confirm = dialog.locator('[data-ux-confirm]');
    await expect(confirm).toContainText('Reverse payment');
    await expect(confirm).toContainText('1,500.00');
    await expect(confirm).toContainText('Amina');
    await expect(confirm).toBeDisabled();

    // Keyboard only: Tab reaches the literal field; a near miss does not unlock confirm.
    const literal = dialog.getByLabel(/Type REVERSE to confirm/);
    for (let i = 0; i < 6 && !(await literal.evaluate((el) => el === document.activeElement)); i += 1) {
      await page.keyboard.press('Tab');
    }
    await expect(literal).toBeFocused();
    await page.keyboard.type('reverse');
    await expect(confirm).toBeDisabled();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('REVERSE');
    await expect(confirm).toBeEnabled();
    await page.keyboard.press('Enter');

    // The first commit carried the reviewed digest and was refused as stale.
    await expect(dialog.locator('[data-ux-confirmation="stale"]')).toBeVisible();
    expect(server.commits[0].body.confirmed_effect_digest).toBe(D1);
    expect(server.commits[0].body.intent_id).toBe(server.commits[0].idempotencyKey);
    await expect(dialog.locator('[data-ux-confirm]')).toHaveCount(0);
    await expect(page.getByTestId('ux-committed')).not.toContainText('Recorded');

    // Review again (keyboard): the new amount is shown and the literal must be typed again.
    const review = dialog.getByRole('button', { name: 'Review again' });
    await expect(review).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog.locator('[data-ux-effect-amount]')).toContainText('1,750.00');
    await expect(literal).toHaveValue('');
    await expect(dialog.locator('[data-ux-confirm]')).toBeDisabled();
    await expect(literal).toBeFocused();
    await page.keyboard.type('REVERSE');
    await page.keyboard.press('Enter');

    // The second commit binds the NEW digest under a NEW intent / Idempotency-Key.
    await expect(dialog).toBeHidden();
    expect(server.commits).toHaveLength(2);
    expect(server.commits[1].body.confirmed_effect_digest).toBe(D2);
    expect(server.commits[1].idempotencyKey).toBeTruthy();
    expect(server.commits[1].idempotencyKey).not.toBe(server.commits[0].idempotencyKey);
    expect(server.commits.every((c) => typeof c.body.confirmed_effect_digest === 'string')).toBe(true);
    await expect(page.getByTestId('ux-committed')).toContainText('Recorded by the server');
    // Focus returns to the control that opened the dialog.
    await expect(page.getByTestId('ux-trigger')).toBeFocused();
  });

  test('an unknown outcome inside the dialog offers check status by the original reference and no retry', async ({ page }) => {
    const server = await playBackend(page, async (_c, route) => {
      await route.abort('timedout');
    });
    await page.route('**/api/v1/__ux-harness/effects/status/**', (route) =>
      route.fulfill({ json: { success: true, data: { status: 'STILL_UNKNOWN' } } }),
    );
    const dialog = await open(page);
    await dialog.getByLabel(/Type REVERSE to confirm/).fill('REVERSE');
    await dialog.locator('[data-ux-confirm]').click();
    const unknown = dialog.locator('[data-ux-outcome="unknown"]');
    await expect(unknown).toBeVisible();
    await expect(unknown.locator('[data-ux-reference]')).toHaveText(server.commits[0].idempotencyKey ?? 'missing');
    await expect(dialog.locator('[data-ux-confirm]')).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: /retry|try again|pay again|charge|submit again/i })).toHaveCount(0);
    await unknown.getByRole('button', { name: 'Check status' }).click();
    await expect(unknown.getByRole('status')).toContainText('Still not confirmed');
    expect(server.commits).toHaveLength(1);
  });
});
