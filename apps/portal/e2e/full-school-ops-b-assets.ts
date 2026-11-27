import { test, expect } from './auth.fixture';
import { expectAuthenticatedView } from './authenticated-view';
import { declareOpsBJourney, opsBFixture } from './full-school-ops-b-gate';

/**
 * Assets and stock (features 58 and 59): reserving and handing over an asset, the stock
 * advisories read and a physical stock count. Acquisition receipts, maintenance and disposal need
 * approvals by several separate actors (FR-001, FR-005, FR-007), and the seed has one
 * administrator, so they are not journeys here.
 *
 * Copy comes from src/pages/asset-journeys (AssignmentsPanel, HandoverCard, AdvisoriesPanel)
 * and src/pages/inventory/asset-stock.
 */
const ASSET = opsBFixture('E2E_ASSET_NAME');
const RECIPIENT = opsBFixture('E2E_ASSET_RECIPIENT_NAME');
const STOCK_ITEM = opsBFixture('E2E_STOCK_ITEM_ID');
const COUNTED = opsBFixture('E2E_STOCK_COUNTED_QUANTITY');

export function declareAssetJourneys(): void {
  declareOpsBJourney(
    'asset assignment',
    { E2E_ASSET_NAME: ASSET, E2E_ASSET_RECIPIENT_NAME: RECIPIENT },
    () =>
      test.describe('school operations B: asset assignment and handover', () => {
        test('BP-BLUEPRINT-0758-001: the administrator reserves an available asset for a recipient and hands it over once; the card then waits for the recipient to confirm', async ({
          seededAdminPage: page,
        }) => {
          await page.goto('/admin/asset-journeys', { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(page, '/admin/asset-journeys', /^assets and stock$/i);
          await page.getByRole('tab', { name: 'Assignments' }).click();

          const reserve = page.getByRole('region', { name: 'Assign an asset' });
          await reserve.getByRole('combobox', { name: /^Asset/ }).fill(ASSET);
          await page.getByRole('option', { name: new RegExp(escapeRegExp(ASSET)) }).first().click();
          await reserve.getByRole('combobox', { name: /^Recipient/ }).fill(RECIPIENT);
          await page.getByRole('option', { name: RECIPIENT, exact: true }).first().click();
          await reserve.getByRole('button', { name: 'Reserve for recipient' }).click();

          const handovers = page.getByRole('region', { name: 'Handovers' });
          await expect(handovers.getByText(`Reserved for ${RECIPIENT}. Hand it over to start the acknowledgement.`)).toBeVisible({
            timeout: 20_000,
          });
          await handovers.getByRole('button', { name: 'Hand over' }).click();

          await expect(handovers.getByText(`Handed to ${RECIPIENT}. Waiting for them to confirm.`)).toBeVisible({
            timeout: 20_000,
          });
          await expect(handovers.getByText(/^Handover reference /)).toBeVisible();
          // Exactly once: the handed-over card offers no second handover.
          await expect(handovers.getByRole('button', { name: 'Hand over' })).toHaveCount(0);
        });
      })
  );

  declareOpsBJourney('stock advisories', {}, () =>
    test.describe('school operations B: stock advisories', () => {
      test('BP-BLUEPRINT-0761-001: stock advisories are read-only; the tab says nothing was ordered or charged and offers no order action', async ({
        seededAdminPage: page,
      }) => {
        await page.goto('/admin/asset-journeys', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/admin/asset-journeys', /^assets and stock$/i);
        await page.getByRole('tab', { name: 'Stock advisories' }).click();

        const panel = page.getByRole('tabpanel');
        await expect(panel.getByText('Advisory only, no order placed. Nothing was ordered or charged.')).toBeVisible({
          timeout: 15_000,
        });
        await expect(panel.getByRole('button', { name: /order|purchase|pay/i })).toHaveCount(0);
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
