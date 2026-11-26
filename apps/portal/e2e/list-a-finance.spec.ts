import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import type { Page } from '@playwright/test';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A finance journeys: fee-policy draft and
 * publication, invoice issuance, manual settlement, allocation, correction and
 * payment reversal, in the order the money moves.
 *
 * Every test drives the real portal screen for its operation and asserts the
 * screen's own answer. Today that answer is a REFUSAL for all seven
 * operations, in two classes:
 *
 *  - the room for the operation is missing (the screen's own request contract
 *    diverges from the route, or no screen posts the route at all): those tests
 *    are titled NOT_PROVEN with the missing path, as the journey rules require;
 *  - the screen is complete and the server refuses the operation by release
 *    admission: those tests keep the operation id and assert the registered
 *    code, because the refusal is the product behaviour, not a missing screen.
 *
 * No test proves a completed journey, and each one fails loudly (with the
 * message on it) as soon as its operation becomes reachable, so the journey can
 * then be promoted to a full success proof. Nothing here calls the API directly
 * to fake a step.
 *
 *   BP-FEE-POLICY-DRAFT-001  /finance/collection/fee-drafts, whose own list
 *                            request (GET /finance/fee-policy-drafts) is
 *                            refused before the editor renders
 *   BP-FEE-POLICY-PUBLISH-001 the only publish control is on that same screen;
 *                            the principal that may publish (finance approver)
 *                            is refused its read (finance.fee.draft is the
 *                            preparer's capability), the preparer is refused
 *                            publication
 *   BP-INVOICE-ISSUE-001     /finance/collection/issue reads
 *                            GET /finance/fee-policy-versions/:id, which no
 *                            controller serves (the finance fee-policy
 *                            controller serves /finance/fee-policy-drafts/:id)
 *   BP-FIN-MANUAL-SETTLEMENT-001 /finance/adjustments/settlements/new posts
 *                            POST /finance/settlements/manual, answered 404
 *                            RELEASE.OPERATION.DISABLED: feature-18 ledger
 *                            routes stay unadmitted while FR-028 legacy money
 *                            writers are LIVE (finance-legacy-writers.inventory)
 *   BP-PAYMENT-ALLOCATE-001  no reachable screen: /finance/collection/
 *                            settlements/:settlementId expects settled/
 *                            allocated/eligible_obligations, which
 *                            GET /finance/settlements/:id does not return, and
 *                            no screen links to it
 *   BP-FIN-CORRECTION-001    /finance/adjustments/corrections and
 *                            /finance/adjustments/corrections/approvals are
 *                            answered 404 RELEASE.OPERATION.DISABLED
 *   BP-PAYMENT-REVERSAL-001  no screen at all: no route or component posts to
 *                            /finance/reversals or
 *                            /finance/payments/:id/reversals
 *
 * Separation of duties is FR-010 / LB-06-F04/F06: the draft is the preparer's,
 * publication, a correction decision and a reversal decision are a different
 * person's. The preparer and the approver are therefore separate principals
 * (auth-principals.ts `finance` and `financeApprover`), each signed in once for
 * the whole run (the login budget is 5 per identifier per 900 s).
 */
const RUN = Date.now().toString(36).toUpperCase();
const CASH_REFERENCE = `E2E-${RUN}-CASH`;
const AMOUNT = '1500.50';
const CURRENCY = 'KES';
const CAPTURED_ON = '2026-11-01';

/**
 * Fixed ids of the synthetic seed (deploy/selfhost/seed/synthetic-seed.sql,
 * pg_temp.bp_uuid(kind, n)): learner 1, its guardian 1 and staff 4 (the finance
 * preparer). They are non-secret seed rows, stable across a rerun, exactly as
 * e2e-principals.mjs hardcodes the grant principal ids. The server derives the
 * school from the session and refuses any row outside it, so acting on the
 * wrong school fails loudly with the server's own refusal rather than passing.
 */
const SEEDED = {
  learnerId: '5e1f0007-0000-4000-8000-000000000001',
  payerRef: '5e1f0009-0000-4000-8000-000000000001',
  custodyHolderId: '5e1f000f-0000-4000-8000-000000000004',
  publishedFeeVersionId: '5e1f000b-0000-4000-8000-000000000001',
} as const;

/** Shape-valid v4 id that names no seeded row; the admission guard refuses before any lookup. */
const PROBE_SETTLEMENT_ID = '5e1f00ff-0000-4000-8000-000000000001';

/** The one registered refusal code of a feature-18 route this stack does not admit. */
const DISABLED = 'RELEASE.OPERATION.DISABLED';

/** Opens one finance screen as the signed-in principal and asserts the product view. */
async function openFinanceScreen(page: Page, path: string, heading: RegExp): Promise<void> {
  await skipToursLikeAUser(page);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, path, heading);
}

/** The feature-18 failure notice prints the server's stable code on its own line. */
const codeLine = (page: Page, code: string) => page.getByText(`Code: ${code}`, { exact: true });

/** The feature-19 failure notice names the failure class in its alert title. */
const refusalTitle = (page: Page, title: string) =>
  page.getByRole('alert').filter({ hasText: title }).first();

declareListAJourney('finance collection and adjustments', ['finance', 'financeApprover'], {}, () =>
  test.describe('list A finance journeys', () => {
    test.describe.configure({ mode: 'serial' });

    test('NOT_PROVEN: BP-FEE-POLICY-DRAFT-001: the fee-drafts screen cannot draft a policy (its own list request is refused before the editor renders)', async ({
      financePage: page,
    }) => {
      test.info().annotations.push({
        type: 'server-refusal',
        description:
          'GET /finance/fee-policy-drafts (portal sends limit + cursor; the route accepts limit + after) is refused before any draft control renders',
      });
      await openFinanceScreen(page, '/finance/collection/fee-drafts', /fee drafts and versions/i);

      // The screen answers with its validation state, so there is no draft to save.
      await expect(
        refusalTitle(page, 'Check the details'),
        'the fee-drafts list is no longer refused; promote this journey to a real draft-and-publish proof',
      ).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('button', { name: 'New fee draft' })).toHaveCount(0);
      await expect(page.getByText(/^Draft saved as version /)).toHaveCount(0);
    });

    test('NOT_PROVEN: BP-FEE-POLICY-PUBLISH-001: no principal can publish from the portal (the approver is refused the draft list, the preparer is refused publication)', async ({
      financePage: preparer,
      financeApproverPage: approver,
    }) => {
      test.info().annotations.push({
        type: 'server-refusal',
        description:
          'GET /finance/fee-policy-drafts is 403 for finance.fee.publish (the list requires finance.fee.draft); POST /finance/fee-policy-drafts/:id/publish is 403 for the preparer',
      });

      // The finance approver holds finance.fee.publish, but the only publish control is
      // on a screen whose reads need the preparer's finance.fee.draft.
      await openFinanceScreen(approver, '/finance/collection/fee-drafts', /fee drafts and versions/i);
      await expect(
        refusalTitle(approver, 'Not permitted'),
        'the approver can now read the draft list; promote this journey to a real publication proof',
      ).toBeVisible({ timeout: 15_000 });
      await expect(approver.getByRole('button', { name: 'Publish version' })).toHaveCount(0);

      // The preparer who may draft is refused publication: draft-edit authority alone
      // never publishes (BP-FEE-POLICY-PUBLISH-AC-001).
      await openFinanceScreen(preparer, '/finance/collection/fee-drafts', /fee drafts and versions/i);
      await expect(refusalTitle(preparer, 'Check the details')).toBeVisible({ timeout: 15_000 });
      await expect(preparer.getByRole('button', { name: 'Publish version' })).toHaveCount(0);
      await expect(preparer.getByText(/published and frozen/)).toHaveCount(0);
    });

    test('NOT_PROVEN: BP-INVOICE-ISSUE-001: the issue screen cannot open a published fee version, so no invoices can be issued (missing screen path)', async ({
      financePage: page,
    }) => {
      test.info().annotations.push({
        type: 'server-refusal',
        description:
          'GET /finance/fee-policy-versions/:id is served by no controller, so 404; the only entry point is the published-version link on the refused fee-drafts screen',
      });

      // With no version the screen states exactly what it needs: a published version.
      await openFinanceScreen(page, '/finance/collection/issue', /issue invoices/i);
      await expect(page.getByText('Choose a published fee version')).toBeVisible();

      // The seeded published version exists, but the reader the screen uses for it does not.
      await openFinanceScreen(
        page,
        `/finance/collection/issue?version=${SEEDED.publishedFeeVersionId}`,
        /issue invoices/i,
      );
      await expect(
        refusalTitle(page, 'Not found'),
        'the version reader is served now; promote this journey to a real issuance proof',
      ).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('button', { name: 'Issue invoices from this version' })).toHaveCount(
        0,
      );
    });

    test('NOT_PROVEN: BP-FIN-MANUAL-SETTLEMENT-001: the record-settlement screen posts the seeded learner amount and is answered 404 RELEASE.OPERATION.DISABLED, so no settlement is recorded (feature-18 routes stay unadmitted while FR-028 legacy writers are LIVE)', async ({
      financePage: page,
    }) => {
      test.setTimeout(60_000);
      test.info().annotations.push({
        type: 'server-refusal',
        description: `POST /finance/settlements/manual -> 404 ${DISABLED}`,
      });
      await openFinanceScreen(
        page,
        '/finance/adjustments/settlements/new',
        /record a cash or bank settlement/i,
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

      // The confirmation shows exactly what will be posted, with the exact decimal amount.
      await expect(page.getByRole('form', { name: 'Confirm settlement' })).toBeVisible();
      await expect(page.getByText(`${CURRENCY} ${AMOUNT}`).first()).toBeVisible();

      await page.getByRole('button', { name: 'Record settlement' }).click();
      await expect(
        codeLine(page, DISABLED),
        'the ledger route is admitted now; promote this journey to a real settlement proof',
      ).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('heading', { name: 'Settlement recorded' })).toHaveCount(0);
    });

    test('NOT_PROVEN: BP-PAYMENT-ALLOCATE-001: no reachable screen can apply a payment to a fee (the allocation screen expects a settlement shape the settlement route does not return)', async ({
      financePage: page,
    }) => {
      test.info().annotations.push({
        type: 'missing-screen',
        description:
          'POST /finance/settlements/:id/allocations has one screen, /finance/collection/settlements/:settlementId, which reads GET /finance/settlements/:id expecting settled/allocated/eligible_obligations (the route returns money/unallocated); no link reaches it',
      });
      await openFinanceScreen(page, '/finance/reports', /report/i);

      await expect(page.getByRole('link', { name: /apply (a |this )?payment to (a )?fee/i })).toHaveCount(0);
      await expect(page.getByRole('button', { name: /apply (a |this )?payment/i })).toHaveCount(0);
      await expect(page.getByText('Apply a payment to fees')).toHaveCount(0);
    });

    test('NOT_PROVEN: BP-FIN-CORRECTION-001: the correction screen cannot load its source and the approval queue is refused, both 404 RELEASE.OPERATION.DISABLED, so no correction is appended', async ({
      financePage: preparer,
      financeApproverPage: approver,
    }) => {
      test.info().annotations.push({
        type: 'server-refusal',
        description: `GET /finance/settlements/:id and GET /finance/corrections -> 404 ${DISABLED}`,
      });

      // The preparer cannot even load the source a correction appends to.
      await openFinanceScreen(preparer, '/finance/adjustments/corrections', /financial corrections/i);
      await preparer.getByLabel('Source settlement ID').fill(PROBE_SETTLEMENT_ID);
      await preparer.getByRole('button', { name: 'Load source' }).click();
      await expect(
        codeLine(preparer, DISABLED),
        'the ledger route is admitted now; promote this journey to a real append-and-approve proof',
      ).toBeVisible({ timeout: 15_000 });
      await expect(preparer.getByRole('form', { name: 'Prepare correction' })).toHaveCount(0);

      // The different person who delivers the decision is refused the queue as well.
      await openFinanceScreen(
        approver,
        '/finance/adjustments/corrections/approvals',
        /approve corrections/i,
      );
      await expect(codeLine(approver, DISABLED)).toBeVisible({ timeout: 15_000 });
      await expect(approver.getByRole('heading', { name: 'Waiting for approval' })).toHaveCount(0);
    });

    test('NOT_PROVEN: BP-PAYMENT-REVERSAL-001: no portal screen reverses a payment (no route or component posts a reversal)', async ({
      financePage: page,
    }) => {
      test.info().annotations.push({
        type: 'missing-screen',
        description:
          'POST /finance/payments/:id/reversals and POST /finance/reversals have no portal route or component; the only occurrence of FEE_PAYMENT_REVERSAL is the UX confirmation test fixture',
      });
      await openFinanceScreen(page, '/finance/reports', /report/i);

      await expect(page.getByRole('button', { name: /reverse/i })).toHaveCount(0);
      await expect(page.getByRole('link', { name: /reverse/i })).toHaveCount(0);
      await expect(page.getByText(/reversal/i)).toHaveCount(0);
    });
  }),
);
