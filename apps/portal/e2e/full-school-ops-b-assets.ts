import { test, expect } from './auth.fixture';
import { expectAuthenticatedView } from './authenticated-view';
import { declareOpsBJourney, opsBFixture } from './full-school-ops-b-gate';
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
        test('BP-BLUEPRINT-0755-001: a physical count is recorded beside the ledger and opens a variance; the on-hand balance does not change', async ({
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
          await dialog.getByRole('button', { name: 'Record count' }).click();
          await expect(dialog).toBeHidden({ timeout: 15_000 });

          await page.getByRole('tab', { name: 'Counts & Variances' }).click();
          const counts = page.getByRole('table', { name: 'physical counts' });
          await expect(counts.getByRole('cell', { name: new RegExp(`^${escapeRegExp(COUNTED)}(\\.0+)? `) }).first()).toBeVisible({
            timeout: 15_000,
          });
          await expect(page.getByRole('table', { name: 'variances' }).getByText('Under investigation').first()).toBeVisible();

          await page.reload({ waitUntil: 'domcontentloaded' });
          await expect(onHand).toHaveText(before as string, { timeout: 15_000 });
        });
      })
  );
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
