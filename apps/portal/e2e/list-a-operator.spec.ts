import { test, expect, loginViaUI } from './auth.fixture';
import { declareListAJourney, listAFixture } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { completeStepUp, STEP_UP_JOURNEY_TIMEOUT_MS } from './list-a-step-up';
import type { Page } from '@playwright/test';
import { strandedOperatorGrants } from './operator-grant-fixture';
import { BUDGET_PACING_TIMEOUT_MS, paceListABudget } from './list-a-budget-pacing';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journey of the platform operator: the
 * redacted operational signal read (BP-OPS-SIGNAL-001, US-08.4).
 *
 * The operator is the self-hosted seed's synthetic operator (seed.sh
 * bootstraps its live PLATFORM grant through the product CLI); its TOTP factor
 * is enrolled by deploy/selfhost/seed/e2e-principals.mjs and its secret is only
 * in the gitignored local accounts file. The operator's other list A rows are
 * not journeys: provisioning, restriction and activation are refused by the
 * backend in every runtime. Platform grant issue and revoke run through
 * /platform-admin/platform-grants (PlatformGrantsPage) behind a
 * PLATFORM_ROLE_GRANT step-up.
 *
 *   E2E_OPS_SIGNAL_JOURNEY     a journey id with an APPROVED operations signal
 *                              inventory (the read answers 404 otherwise)
 *   E2E_PLATFORM_GRANTEE_ID    the dedicated tenant-less synthetic profile
 *                              from seed step 1b (never the school grantee or
 *                              operator), holding no live grant or role label.
 *                              INV-AUTHZ-174 refuses a tenant-bound recipient
 *                              with ACCESS.GRANT.NOT_FOUND.
 */
const JOURNEY = listAFixture('E2E_OPS_SIGNAL_JOURNEY');
const GRANTEE = listAFixture('E2E_PLATFORM_GRANTEE_ID');
const PLATFORM_PURPOSE = 'Grant or remove platform access';
const RUN = Date.now().toString(36);
const GRANT_NOTICE = /^Platform access granted\. Grant ([0-9a-f-]{36}) is ACTIVE\.$/;

declareListAJourney('platform operator signals', ['operator'], { E2E_OPS_SIGNAL_JOURNEY: JOURNEY }, () =>
  test.describe.serial('list A platform operator journeys', () => {
    test('BP-OPS-SIGNAL-001: the operator reads the redacted signal state of one journey; unknown is never shown as healthy', async ({
      operatorPage: page,
    }) => {
      await page.goto('/platform-admin/signals', { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, '/platform-admin/signals', /operational signals/i);
      await page.getByLabel('Journey id').fill(JOURNEY);
      await page.getByRole('button', { name: 'Show signals' }).click();

      const table = page.getByRole('table', { name: `Signals for journey ${JOURNEY}` });
      await expect(table).toBeVisible({ timeout: 15_000 });
      const rows = table.getByRole('row');
      // Header plus at least one approved signal.
      expect(await rows.count()).toBeGreaterThanOrEqual(2);
      await expect(
        page.getByRole('status').filter({ hasText: /signals (alerting or unknown|observed within their threshold)/ })
      ).toBeVisible();
      await expect(page.getByText(/^Dropped events \(reason only\):/)).toBeVisible();
    });
  })
);

/** Grant id issued by the first journey; the serial revoke journey removes exactly that grant. */
let issuedGrantId = '';

async function openPlatformGrants(page: Page) {
  await page.goto('/platform-admin/platform-grants', { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, '/platform-admin/platform-grants', /platform access/i);
}

declareListAJourney('platform operator grants', ['operator'], { E2E_PLATFORM_GRANTEE_ID: GRANTEE }, () =>
  test.describe.serial('list A platform operator grant journeys', () => {
    test.describe.configure({ timeout: STEP_UP_JOURNEY_TIMEOUT_MS });
    test.beforeAll(async ({ browser, baseURL }) => {
      test.setTimeout(BUDGET_PACING_TIMEOUT_MS);
      await paceListABudget('operator-mfa');
      // An earlier interrupted run may have issued but never revoked. Read
      // only this dedicated local fixture, then remove through the SAME
      // guarded UI/password/TOTP path, never by changing an authority row.
      const stranded = strandedOperatorGrants(GRANTEE);
      if (!stranded.length) return;
      // Cleanup must have its OWN session: its purpose elevation must never
      // carry into the issue journey's asserted fresh step-up/refusal proof.
      const context = await browser.newContext({ baseURL });
      try {
        const page = await context.newPage();
        await loginViaUI(page, 'operator');
        for (const id of stranded) {
          await openPlatformGrants(page);
          const remove = page.getByRole('form', { name: 'Remove platform access' });
          await remove.getByLabel('Platform grant ID').fill(id);
          await remove.getByLabel('Removal reason (optional)').fill('E2E interrupted-run fixture cleanup');
          await remove.getByRole('button', { name: 'Remove platform access' }).click();
          await completeStepUp(page, 'operator', PLATFORM_PURPOSE);
          await expect(page.getByRole('alert').filter({ hasText: `Platform access removed. Grant ${id} is REVOKED.` })).toBeVisible({ timeout: 15_000 });
          expect(strandedOperatorGrants(GRANTEE), 'authorized cleanup reads back no live synthetic grant').toEqual([]);
          console.log('[operator-fixture] stranded synthetic grant revoked through portal; live-grant read-back=0');
        }
      } finally {
        await context.close();
      }
    });
    test('BP-GRANT-ISSUE-001 (operator scope): the operator grants platform access after a password + TOTP step-up; the server answers an ACTIVE grant', async ({
      operatorPage: page,
    }) => {
      await openPlatformGrants(page);
      const form = page.getByRole('form', { name: 'Grant platform access' });
      await form.getByLabel('Recipient profile ID').fill(GRANTEE);
      await form.getByLabel('Grant reason (optional)').fill(`E2E platform grant ${RUN}`);
      const submission = page.waitForRequest(
        (request) => request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/access/role-grants/platform')
      );
      await form.getByRole('button', { name: 'Grant platform access' }).click();
      expect((await submission).postDataJSON()).toMatchObject({ principal_id: GRANTEE });
      await completeStepUp(page, 'operator', PLATFORM_PURPOSE, { refuseFirst: true });

      const notice = page.getByRole('alert').filter({ hasText: GRANT_NOTICE });
      await expect(notice).toBeVisible({ timeout: 15_000 });
      issuedGrantId = GRANT_NOTICE.exec(((await notice.textContent()) ?? '').trim())?.[1] ?? '';
      expect(issuedGrantId, 'the server returned the issued grant id').toMatch(/^[0-9a-f-]{36}$/);
      await expect(page.getByLabel('Platform grant ID')).toHaveValue(issuedGrantId);
    });

    test('BP-GRANT-REVOKE-001 (operator scope): the operator removes that grant after a new step-up; a second removal is refused as already revoked', async ({
      operatorPage: page,
    }) => {
      expect(issuedGrantId, 'the issue journey ran first').not.toBe('');
      await openPlatformGrants(page);
      const form = page.getByRole('form', { name: 'Remove platform access' });
      await form.getByLabel('Platform grant ID').fill(issuedGrantId);
      await form.getByLabel('Removal reason (optional)').fill(`E2E platform revoke ${RUN}`);
      await form.getByRole('button', { name: 'Remove platform access' }).click();
      // A new session holds no elevation, so the server asks for the purpose again.
      await completeStepUp(page, 'operator', PLATFORM_PURPOSE);
      await expect(
        page.getByRole('alert').filter({ hasText: `Platform access removed. Grant ${issuedGrantId} is REVOKED.` })
      ).toBeVisible({ timeout: 15_000 });

      // Read back through the server: a new removal of the same grant is refused.
      await form.getByRole('button', { name: 'Remove platform access' }).click();
      await expect(page.getByRole('alert').filter({ hasText: 'This grant is already revoked.' })).toBeVisible({
        timeout: 15_000,
      });
    });
  })
);
