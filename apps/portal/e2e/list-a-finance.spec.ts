import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import { declareUnsavedInputJourneys } from './list-a-unsaved-input';
import type { Page } from '@playwright/test';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A finance journeys, in the order the money moves:
 * fee-policy draft and publication, invoice issuance, manual settlement,
 * allocation, correction and payment reversal.
 *
 * Every test drives the real portal screen for its operation and asserts the
 * screen's own answer. Nothing here calls the API directly to fake a step.
 *
 * Portal reachability (presentation only; the backend authorizes every call):
 * the finance preparer (seed PREPARER, label `finance`, grant finance_preparer)
 * is offered /finance/collection/{fee-drafts,issue,settlements/:id,reversals}
 * and /finance/adjustments/*; the finance approver (seed APPROVER, label
 * `bursar`, grant finance_approver) is offered /finance/collection/fee-drafts,
 * /finance/collection/reversals and /finance/adjustments/corrections/approvals
 * (roles-academic.ts, roles-support.ts, navOperationBindings.ts).
 *
 * Every request each screen sends was re-checked against backend/openapi.json
 * on this tree (method, path, query, body and response shape): the fee-policy
 * list pages with `after`, the issue screen reads GET
 * /finance/fee-policy-drafts/:id, the allocation screen reads the settlement's
 * `money` and the allocation page's ledger summary, and the reversal screen
 * posts POST /finance/reversals and POST /finance/reversals/:id/decision.
 *
 * Two journeys stay NOT_PROVEN, each for a reason on the backend side:
 *   BP-FEE-POLICY-PUBLISH-001 every fee-policy read (GET
 *                            /finance/fee-policy-drafts and .../:id) needs
 *                            finance.fee.draft (FeePolicyDraftAuthority), which
 *                            finance_approver does not hold, so the approver
 *                            cannot find a draft or its expected_revision; the
 *                            preparer is refused publication (finance.fee.publish)
 *   BP-PAYMENT-ALLOCATE-001  the allocation screen opens from the recorded
 *                            settlement, but applying needs an obligation id and
 *                            no route lists a learner's open obligations; the
 *                            issuance results carry no id for an obligation the
 *                            seed already issued (existing_obligation refusal)
 *
 * Separation of duties is FR-010 / LB-06-F04/F06 / LB-07: the preparer and the
 * approver are separate principals (auth-principals.ts `finance` and
 * `financeApprover`). Both principal fixtures take the one default `page`, so
 * each test drives exactly one principal; the serial order hands the recorded
 * settlement from the preparer's test to the approver's.
 */
const RUN = Date.now().toString(36).toUpperCase();
const DRAFT_NAME = `E2E ${RUN} tuition draft`;
declareUnsavedInputJourneys('finance');
const CASH_REFERENCE = `E2E-${RUN}-CASH`;
const AMOUNT = '1500.50';
const CURRENCY = 'KES';
const CAPTURED_ON = '2026-11-01';
/** Unique per run, so the approver opens this run's correction and no older one. */
const CORRECTION_AMOUNT = `${100 + (Date.now() % 900)}.00`;
const REVERSAL_AMOUNT = '200.00';
const ALLOCATION_AMOUNT = '300.00';
/** AMOUNT (1500.50) minus ALLOCATION_AMOUNT, with or without a thousands separator. */
const UNAPPLIED_AFTER_ALLOCATION = /\b1,?200\.50\b/;
const AMOUNT_SHOWN = /\b1,?500\.50\b/;

/**
 * Fixed ids of the synthetic seed (deploy/selfhost/seed/synthetic-seed.sql,
 * pg_temp.bp_uuid(kind, n)): academic year 1, learner 1, its guardian 1, staff 4
 * (the finance preparer) and the published fee version. Non-secret seed rows,
 * stable across a rerun. The server derives the school from the session and
 * refuses any row outside it.
 */
const SEEDED = {
  academicYearId: '5e1f0003-0000-4000-8000-000000000001',
  learnerId: '5e1f0007-0000-4000-8000-000000000001',
  payerRef: '5e1f0009-0000-4000-8000-000000000001',
  custodyHolderId: '5e1f000f-0000-4000-8000-000000000004',
  publishedFeeVersionId: '5e1f000b-0000-4000-8000-000000000001',
  // synthetic-seed.sql fee_structures bp_uuid(16, 1) "Synthetic Tuition".
  tuitionFeeStructureId: '5e1f0010-0000-4000-8000-000000000001',
} as const;

/** The seed's own precedence entry (synthetic-seed.sql: V1 discounts disabled, 'none' marker). */
const DISCOUNT_ORDER = 'none';

/** Opens one finance screen as the signed-in principal and asserts the product view. */
async function openFinanceScreen(page: Page, path: string, heading: RegExp): Promise<void> {
  await skipToursLikeAUser(page);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, path, heading);
}

/** The feature-19 failure notice names the failure class in its alert title. */
const refusalTitle = (page: Page, title: string) =>
  page.getByRole('alert').filter({ hasText: title }).first();

/** The value beside one label of a definition list (feature-18 ValueList). */
const valueOf = (page: Page, label: string) => page.locator(`dt:text-is("${label}") + dd`).first();

/** The settlement the preparer records; later journeys act on it. */
let settlementId = '';

function requireSettlement(): string {
  expect(settlementId, 'the manual settlement journey recorded no settlement').toMatch(
    /^[0-9a-f-]{36}$/
  );
  return settlementId;
}

declareListAJourney('finance collection and adjustments', ['finance', 'financeApprover'], {}, () =>
  test.describe('list A finance journeys', () => {
    test.describe.configure({ mode: 'serial' });

    test('BP-FEE-POLICY-DRAFT-001: the finance preparer saves a new fee-policy draft on the fee-drafts screen and it is listed as draft revision 1', async ({
      financePage: page,
    }) => {
      await openFinanceScreen(page, '/finance/collection/fee-drafts', /fee drafts and versions/i);
      await expect(refusalTitle(page, 'Check the details')).toHaveCount(0);
      await page.getByRole('button', { name: 'New fee draft' }).click();
      await page.getByLabel('Fee name').fill(DRAFT_NAME);
      await page.getByLabel('Academic year (UUID)').fill(SEEDED.academicYearId);
      await page.getByLabel('Currency code (3 letters)').fill(CURRENCY);
      await page.getByLabel('Discount order').fill(DISCOUNT_ORDER);
      // The seed's published version uses the same due rule: publish refuses a draft without one.
      await page.getByLabel('Due rule').click();
      await page.getByRole('option', { name: 'Day of the month (1-31)' }).click();
      await page.getByLabel('Due offset').fill('10');
      await page.getByLabel('Fee structure IDs').fill(SEEDED.tuitionFeeStructureId);
      await page.getByRole('button', { name: 'Save draft' }).click();

      await expect(page.getByText('Draft saved as revision 1.')).toBeVisible({ timeout: 15_000 });
      await expect(
        page.getByRole('button', { name: new RegExp(`${DRAFT_NAME}.*Draft revision 1`) })
      ).toBeVisible();
    });

    test('BP-FEE-POLICY-PUBLISH-001: the preparer who drafted is refused publication of that draft (draft-edit authority alone never publishes)', async ({
      financePage: preparer,
    }) => {
      await openFinanceScreen(
        preparer,
        '/finance/collection/fee-drafts',
        /fee drafts and versions/i
      );
      await preparer.getByRole('button', { name: new RegExp(DRAFT_NAME) }).click();
      await preparer.getByRole('button', { name: 'Publish version' }).click();
      const dialog = preparer.getByRole('dialog', { name: 'Publish this fee version?' });
      const answered = preparer.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          /\/finance\/fee-policy-drafts\/[^/]+\/publish$/.test(new URL(response.url()).pathname)
      );
      await dialog.getByRole('button', { name: 'Publish and freeze' }).click();
      const response = await answered;
      // Record status and key names only; never log response values or credentials.
      const body = (await response.json()) as Record<string, unknown>;
      test.info().annotations.push({
        type: 'fee-publish-response',
        description: `status=${response.status()} keys=${Object.keys(body).sort().join(',')}`,
      });
      expect(response.status()).toBe(403);
      await expect(dialog.getByRole('alert').filter({ hasText: 'Not permitted' })).toBeVisible({
        timeout: 15_000,
      });
      await expect(preparer.getByText(/^Version \d+ published and frozen\.$/)).toHaveCount(0);
    });

    test("BP-FEE-POLICY-PUBLISH-001: a different finance approver opens the preparer's draft and publishes it as frozen version 1 (O-19-1)", async ({
      financeApproverPage: approver,
    }) => {
      await openFinanceScreen(
        approver,
        '/finance/collection/fee-drafts',
        /fee drafts and versions/i
      );
      await approver
        .getByRole('button', { name: new RegExp(`${DRAFT_NAME}.*Draft revision 1`) })
        .click();
      await approver.getByRole('button', { name: 'Publish version' }).click();
      const dialog = approver.getByRole('dialog', { name: 'Publish this fee version?' });
      await dialog.getByRole('button', { name: 'Publish and freeze' }).click();
      await expect(approver.getByText('Version 1 published and frozen.')).toBeVisible({
        timeout: 15_000,
      });
      await expect(
        approver.getByRole('button', { name: new RegExp(`${DRAFT_NAME}.*Published version 1`) })
      ).toBeVisible();
    });

    test('BP-INVOICE-ISSUE-001: the preparer opens the seeded published version from the fee-drafts screen and an issuance run completes with a result for every learner', async ({
      financePage: page,
    }) => {
      test.setTimeout(120_000);
      await openFinanceScreen(page, '/finance/collection/fee-drafts', /fee drafts and versions/i);
      // The seeded version is listed by its own name; this run's draft is now published too.
      await page.getByRole('button', { name: /Synthetic Grade 7 Fee Schedule 2027/ }).click();
      const issueLink = page.locator(
        `a[href="/finance/collection/issue?version=${SEEDED.publishedFeeVersionId}"]`
      );
      await expect(issueLink, 'the seeded published version is not listed').toBeVisible({
        timeout: 15_000,
      });
      await issueLink.click();
      await expect(page.getByRole('heading', { name: /\(frozen\)$/ })).toBeVisible({
        timeout: 15_000,
      });
      await page.getByRole('button', { name: 'Issue invoices from this version' }).click();

      await expect(
        page.getByRole('heading', {
          name: `Issuance results for fee version ${SEEDED.publishedFeeVersionId}`,
        })
      ).toBeVisible({ timeout: 30_000 });
      // A large cohort is decided in chunks; resume until nothing is pending.
      const resume = page.getByRole('button', { name: /^Resume \d+ unfinished items$/ });
      const complete = page.getByText('Complete: every learner in the list has a result.');
      for (let round = 0; round < 10; round += 1) {
        if (await complete.isVisible()) break;
        await expect(resume).toBeEnabled();
        const batchPath = `/api/v1/finance/obligation-batches/${new URL(page.url()).searchParams.get('batch')}`;
        const resumed = page.waitForResponse(
          (response) =>
            response.request().method() === 'POST' &&
            new URL(response.url()).pathname === `${batchPath}/resume`
        );
        const refreshed = page.waitForResponse(
          (response) =>
            response.request().method() === 'GET' && new URL(response.url()).pathname === batchPath
        );
        const items = page.waitForResponse(
          (response) =>
            response.request().method() === 'GET' &&
            new URL(response.url()).pathname === `${batchPath}/items`
        );
        await resume.click();
        expect((await resumed).status()).toBe(200);
        const response = await refreshed;
        expect(response.status()).toBe(200);
        expect((await items).status()).toBe(200);
        const body = (await response.json()) as {
          data?: { counts: { pending: number } };
          counts?: { pending: number };
        };
        const pending = (body.data ?? body).counts?.pending;
        expect(typeof pending, 'the refreshed batch must carry a pending count').toBe('number');
        // Wait for React to commit this exact refreshed snapshot before deciding to resume again.
        await expect(
          page.getByRole('status').filter({ hasText: 'Learners in list:' })
        ).toContainText(`Not finished: ${pending}.`);
        if (pending === 0) {
          await expect(complete).toBeVisible();
          break;
        }
        await expect(resume).toHaveText(`Resume ${pending} unfinished items`);
      }
      await expect(page.getByText('Complete: every learner in the list has a result.')).toBeVisible(
        {
          timeout: 30_000,
        }
      );
      await expect(page.getByText(/Not finished: 0\./)).toBeVisible();
      await expect(
        page.getByRole('table', { name: 'Issuance result for each learner' })
      ).toBeVisible();
    });

    test('BP-FIN-MANUAL-SETTLEMENT-001: the preparer records a cash settlement for the seeded learner with the exact decimal amount and it links to allocation and reversal', async ({
      financePage: page,
    }) => {
      test.setTimeout(60_000);
      await openFinanceScreen(
        page,
        '/finance/adjustments/settlements/new',
        /record a cash or bank settlement/i
      );
      const form = page.getByRole('form', { name: 'Settlement details' });
      await expect(form).toBeVisible();
      await page.getByLabel('Method').selectOption('cash');
      await page.getByLabel('Cash receipt number').fill(CASH_REFERENCE);
      await page.getByLabel('Date received').fill(CAPTURED_ON);
      await page.getByLabel('Currency').selectOption(CURRENCY);
      await page.getByLabel('Amount received').fill(AMOUNT);
      await page.getByLabel('Payer ID').fill(SEEDED.payerRef);
      await page.getByLabel('Learner ID').fill(SEEDED.learnerId);
      await page.getByLabel('Custody evidence reference').fill(`E2E custody ${RUN}`);
      await page.getByLabel('Custody holder ID').fill(SEEDED.custodyHolderId);
      await page.getByRole('button', { name: 'Check details' }).click();

      await expect(page.getByRole('form', { name: 'Confirm settlement' })).toBeVisible();
      await expect(page.getByText(`${CURRENCY} ${AMOUNT}`).first()).toBeVisible();
      await page.getByRole('button', { name: 'Record settlement' }).click();

      await expect(page.getByRole('heading', { name: 'Settlement recorded' })).toBeVisible({
        timeout: 15_000,
      });
      await expect(valueOf(page, 'Reference')).toHaveText(CASH_REFERENCE);
      await expect(valueOf(page, 'Amount received')).toHaveText(`${CURRENCY} ${AMOUNT}`);
      await expect(valueOf(page, 'Not yet allocated')).toHaveText(`${CURRENCY} ${AMOUNT}`);
      settlementId = ((await valueOf(page, 'Settlement ID').textContent()) ?? '').trim();
      const id = requireSettlement();
      const next = page.getByRole('navigation', { name: 'Next steps for this payment' });
      await expect(next.getByRole('link', { name: 'Apply this payment to fees' })).toHaveAttribute(
        'href',
        `/finance/collection/settlements/${id}`
      );
      await expect(next.getByRole('link', { name: 'Reverse this payment' })).toHaveAttribute(
        'href',
        `/finance/collection/reversals?settlement=${id}`
      );
    });

    test("BP-PAYMENT-ALLOCATE-001: the preparer applies part of the recorded manual settlement to the learner's issued fee and the unapplied remainder falls by exactly that amount", async ({
      financePage: page,
    }) => {
      const id = requireSettlement();
      await openFinanceScreen(
        page,
        `/finance/collection/settlements/${id}`,
        /apply a payment to fees/i
      );
      const notApplied = page
        .locator('dt', { hasText: 'Not yet applied' })
        .locator('xpath=following-sibling::dd[1]');
      await expect(notApplied).toContainText(AMOUNT_SHOWN, { timeout: 15_000 });
      const fees = page.getByRole('radiogroup', { name: 'Fee to apply to' });
      await expect(
        fees,
        'the learner has no outstanding fee issued by the invoice journey'
      ).toBeVisible({
        timeout: 15_000,
      });
      await fees.getByRole('radio').first().check();
      await page.getByLabel('Amount to apply').fill(ALLOCATION_AMOUNT);
      await page.getByRole('button', { name: 'Apply amount' }).click();
      await expect(notApplied).toContainText(UNAPPLIED_AFTER_ALLOCATION, { timeout: 15_000 });
      await expect(
        page.locator('dt', { hasText: 'Applied to fees' }).locator('xpath=following-sibling::dd[1]')
      ).toContainText(ALLOCATION_AMOUNT);
    });

    test('BP-FIN-CORRECTION-001: the preparer loads the recorded settlement and sends a credit correction for approval', async ({
      financePage: page,
    }) => {
      const id = requireSettlement();
      await openFinanceScreen(page, '/finance/adjustments/corrections', /financial corrections/i);
      await page.getByLabel('Source settlement ID').fill(id);
      await page.getByRole('button', { name: 'Load source' }).click();
      const prepare = page.getByRole('form', { name: 'Prepare correction' });
      await expect(prepare).toBeVisible({ timeout: 15_000 });
      await prepare.getByLabel('Kind of correction').selectOption('credit');
      await prepare.getByLabel(`Amount (${CURRENCY})`).fill(CORRECTION_AMOUNT);
      await prepare.getByLabel('Base version').fill('0');
      await prepare.getByLabel('Reason').fill(`E2E ${RUN} correction`);
      await prepare.getByLabel('Evidence reference').fill(`E2E-${RUN}-FORM`);
      await prepare.getByRole('button', { name: 'Send for approval' }).click();

      await expect(page.getByText('Status: Waiting for approval')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('form', { name: 'Prepare correction' })).toHaveCount(0);
    });

    test('BP-FIN-CORRECTION-001: a different finance approver approves that correction from the approval queue', async ({
      financeApproverPage: approver,
    }) => {
      const id = requireSettlement();
      await openFinanceScreen(
        approver,
        '/finance/adjustments/corrections/approvals',
        /approve corrections/i
      );
      await expect(approver.getByRole('heading', { name: 'Waiting for approval' })).toBeVisible({
        timeout: 15_000,
      });
      await approver
        .getByRole('button', { name: `Open credit correction of ${CURRENCY} ${CORRECTION_AMOUNT}` })
        .first()
        .click();
      await expect(valueOf(approver, 'Source settlement ID')).toHaveText(id, { timeout: 15_000 });
      await approver.getByRole('radio', { name: 'Approve' }).check();
      await approver.getByRole('button', { name: 'Submit decision' }).click();

      await expect(approver.getByText('The correction was approved.')).toBeVisible({
        timeout: 15_000,
      });
      await expect(approver.getByText('Status: Approved')).toBeVisible();
    });

    test('BP-PAYMENT-REVERSAL-001: the preparer requests a reversal of the recorded settlement and nothing changes until it is decided', async ({
      financePage: page,
    }) => {
      const id = requireSettlement();
      await openFinanceScreen(
        page,
        `/finance/collection/reversals?settlement=${id}`,
        /reverse a payment/i
      );
      await expect(page.getByLabel('Payment to reverse')).toHaveValue(id);
      await page.getByLabel('Amount to reverse').fill(REVERSAL_AMOUNT);
      await page.getByLabel('Currency').fill(CURRENCY);
      await page.getByLabel('Reason').fill(`E2E ${RUN} reversal`);
      await page.getByRole('button', { name: 'Request reversal' }).click();

      const result = page.getByRole('status').filter({ hasText: 'Reversal requested for' });
      await expect(result).toBeVisible({ timeout: 15_000 });
      await expect(result).toContainText('Status: requested');
    });

    test('BP-PAYMENT-REVERSAL-001: a different finance approver applies the requested reversal from the decision queue', async ({
      financeApproverPage: approver,
    }) => {
      const id = requireSettlement();
      await openFinanceScreen(approver, '/finance/collection/reversals', /reverse a payment/i);
      const queue = approver.getByRole('table', { name: 'Requested reversals' });
      await expect(queue).toBeVisible({ timeout: 15_000 });
      const row = queue.getByRole('row').filter({ hasText: id });
      await expect(row, 'the requested reversal is not in the approver queue').toHaveCount(1);
      await row.getByRole('button', { name: /^Apply reversal / }).click();
      // The decided reversal leaves the requested queue on refetch; the screen keeps the
      // server's recorded outcome for that settlement.
      await expect(
        approver.getByText(`Decision recorded for settlement ${id}: applied`)
      ).toBeVisible({ timeout: 15_000 });
      await expect(queue.getByRole('row').filter({ hasText: id })).toHaveCount(0);
    });
  })
);
