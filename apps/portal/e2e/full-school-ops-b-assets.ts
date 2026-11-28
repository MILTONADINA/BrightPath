import { test, expect } from './auth.fixture';
import { expectAuthenticatedView } from './authenticated-view';
import { declareOpsBJourney, opsBFixture } from './full-school-ops-b-gate';
import { errorCodeOf } from './full-school-ops-a-helpers';
import { ADMIN_HOME, expectRefused, expectSentHome } from './not-proven-refusal';

/**
 * Assets and stock (features 58 and 59): reserving and handing over an asset, the stock
 * advisories read and a physical stock count. Acquisition receipts, maintenance and disposal need
 * approvals by several separate actors (FR-001, FR-005, FR-007), and the seed has one
 * administrator, so they are not journeys here.
 *
 * The asset journeys workspace (/admin/asset-journeys: assignments, handovers, stock advisories) has no success path
 * on FIRST_SCHOOL_PORTAL_V1 (docs/release/P7_ROUTE_ACCESS_FINDINGS.md row /admin/asset-journeys): feature-58 Release
 * Status ("Not in list A, B or C ... Disabled; routes absent or denied"), its stage capabilities are working labels
 * with no grant source ("a role label or rank grants none of them"), the route table gives the path no owner, and
 * AssetJourneyAdmissionGuard (ASSET_JOURNEY_ADMITTED_OPERATIONS is empty) answers every journey operation 404
 * RELEASE.OPERATION.DISABLED before any domain read. Those journeys are NOT_PROVEN and prove that refusal. The stock
 * item screen (/admin/inventory/stock/:itemId) is owned by the `admin` label and stays a success journey.
 *
 * Copy comes from src/pages/asset-journeys (AssignmentsPanel, HandoverCard, AdvisoriesPanel)
 * and src/pages/inventory/asset-stock.
 */
const ASSET = opsBFixture('E2E_ASSET_NAME');
const RECIPIENT = opsBFixture('E2E_ASSET_RECIPIENT_NAME');
const STOCK_ITEM = opsBFixture('E2E_STOCK_ITEM_ID');
const COUNTED = opsBFixture('E2E_STOCK_COUNTED_QUANTITY');
const WORKSPACE = /^assets and stock$/i;

export function declareAssetJourneys(): void {
  declareOpsBJourney(
    'asset assignment',
    { E2E_ASSET_NAME: ASSET, E2E_ASSET_RECIPIENT_NAME: RECIPIENT },
    () =>
      test.describe('school operations B: asset assignment and handover', () => {
        test('NOT_PROVEN: BP-BLUEPRINT-0758-001 reserving the seeded asset for a staff recipient and handing it over once (feature 58: not in FIRST_SCHOOL_PORTAL_V1, and asset.reservation.create / asset.handover.create have no grant source). Proven here only: the administrator is sent to the admin dashboard from /admin/asset-journeys without the workspace or a Reserve control, and the server answers the custody report 404 RELEASE.OPERATION.DISABLED', async ({
          seededAdminPage: page,
        }) => {
          await expectSentHome(page, '/admin/asset-journeys', ADMIN_HOME, WORKSPACE);
          await expect(page.getByRole('button', { name: 'Reserve for recipient' })).toHaveCount(0);
          await expect(page.getByRole('region', { name: 'Handovers' })).toHaveCount(0);
          await expectRefused(page, '/assets/reports/custody', 404, 'RELEASE.OPERATION.DISABLED');
        });
      })
  );

  declareOpsBJourney('stock advisories', {}, () =>
    test.describe('school operations B: stock advisories', () => {
      test('NOT_PROVEN: BP-BLUEPRINT-0761-001 the read-only stock advisories tab (feature 58: not in FIRST_SCHOOL_PORTAL_V1, asset.advisory.list has no grant source). Proven here only: the administrator is sent to the admin dashboard from /admin/asset-journeys without the advisories tab or any order action, and the server answers GET /assets/stores/advisories 404 RELEASE.OPERATION.DISABLED', async ({
        seededAdminPage: page,
      }) => {
        await expectSentHome(page, '/admin/asset-journeys', ADMIN_HOME, WORKSPACE);
        await expect(page.getByRole('tab', { name: 'Stock advisories' })).toHaveCount(0);
        await expect(
          page.getByRole('tabpanel', { name: 'Stock advisories' }).getByRole('button', { name: /order|purchase|pay/i })
        ).toHaveCount(0);
        await expectRefused(page, '/assets/stores/advisories', 404, 'RELEASE.OPERATION.DISABLED');
      });
    })
  );

  declareOpsBJourney(
    'stock count',
    { E2E_STOCK_ITEM_ID: STOCK_ITEM, E2E_STOCK_COUNTED_QUANTITY: COUNTED },
    () =>
      test.describe('school operations B: stock count', () => {
        // Feature 59 Release Status: BP-BLUEPRINT-0755-001 is "Not in list A, B or C of FIRST_SCHOOL_PORTAL_V1 ...
        // Disabled; routes absent or denied", so no count may be recorded on this profile. The seeded store item has
        // no asset class, and a missing class fails closed (backend asset-class-enablement.helper.ts, FR-012): the
        // server refuses the count with 403 ASSET.CLASS.NOT_ENABLED (run 4 run-105901, run 5b). The stock item screen
        // itself is owned by the `admin` label, so the journey opens it and proves the count has no effect.
        test('NOT_PROVEN: BP-BLUEPRINT-0755-001 recording a physical count beside the ledger and opening a variance (feature 59 Release Status: not in FIRST_SCHOOL_PORTAL_V1, "Disabled; routes absent or denied"). Proven here only: the server refuses the count of the seeded unclassified store item with 403 ASSET.CLASS.NOT_ENABLED, the dialog stays open with "This class is not enabled for your school.", and after a reload the on-hand balance is unchanged and no count is listed', async ({
          seededAdminPage: page,
        }) => {
          const route = `/admin/inventory/stock/${STOCK_ITEM}`;
          await page.goto(route, { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(page, route, /^stock item$/i);

          const onHand = page.locator('dt', { hasText: /^On hand$/ }).locator('xpath=following-sibling::dd[1]');
          await expect(onHand).toBeVisible({ timeout: 15_000 });
          const before = (await onHand.textContent())?.trim();
          expect(before, 'the balance card shows an on-hand figure').toBeTruthy();

          await page.getByRole('button', { name: 'Record count' }).click();
          const dialog = page.getByRole('dialog', { name: 'Record count' });
          await dialog.getByLabel('Counted quantity').fill(COUNTED);
          const answer = page.waitForResponse(
            (response) =>
              response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/assets/stores/counts')
          );
          await dialog.getByRole('button', { name: 'Record count' }).click();
          const refused = await answer;
          const body: unknown = await refused.json().catch(() => null);
          expect(refused.status(), 'POST /assets/stores/counts status').toBe(403);
          expect(errorCodeOf(body), 'POST /assets/stores/counts refusal code').toBe('ASSET.CLASS.NOT_ENABLED');
          await expect(dialog.getByRole('alert')).toHaveText('This class is not enabled for your school.');
          await expect(dialog).toBeVisible();

          // The count list itself is refused for this caller (403 AUTH.ROLE.INSUFFICIENT, stack B run-011604), so the screen can never show
          // "no count was recorded": while the read is pending, or once it is refused, the tab has no table at all and
          // "no such cell" would hold vacuously. What CAN be observed is asserted: the list read is answered by the
          // server with the registered refusal, the tab shows no table, and the on-hand balance is unchanged after a
          // reload (above). Whether a count row exists server-side is proven by the backend's own tests, not here.
          const countsRead = page.waitForResponse(
            (response) =>
              response.request().method() === 'GET' && /\/counts$/.test(new URL(response.url()).pathname),
            { timeout: 30_000 }
          );
          await page.reload({ waitUntil: 'domcontentloaded' });
          await expect(onHand).toHaveText(before as string, { timeout: 15_000 });
          await page.getByRole('tab', { name: 'Counts & Variances' }).click();
          const listAnswer = await countsRead;
          const listBody: unknown = await listAnswer.json().catch(() => null);
          expect(listAnswer.status(), 'GET counts status').toBe(403);
          expect(errorCodeOf(listBody), 'GET counts refusal code').toBe('AUTH.ROLE.INSUFFICIENT');
          await expect(page.getByRole('table', { name: 'physical counts' })).toHaveCount(0);
        });
      })
  );
}
