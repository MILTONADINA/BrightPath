import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journey of the platform operator: the
 * redacted operational signal read (BP-OPS-SIGNAL-001, US-08.4).
 *
 * The operator is the self-hosted seed's synthetic operator (seed.sh
 * bootstraps its live PLATFORM grant through the product CLI); its TOTP factor
 * is enrolled by deploy/selfhost/seed/e2e-principals.mjs and its secret is only
 * in the gitignored local accounts file. The operator's other list A rows are
 * not journeys: provisioning, restriction and activation are refused by the
 * backend in every runtime, and platform grant issue/revoke and session
 * revocation of a named principal have no portal control (see the list A
 * journey matrix).
 *
 *   E2E_OPS_SIGNAL_JOURNEY   a journey id with an APPROVED operations signal
 *                            inventory (the read answers 404 otherwise)
 */
const JOURNEY = process.env.E2E_OPS_SIGNAL_JOURNEY ?? '';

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
