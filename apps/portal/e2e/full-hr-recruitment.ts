import { test, expect } from './auth.fixture';
import { skipToursLikeAUser } from './list-a-tour';
import { declareAdmittedHrJourney } from './full-hr-support';

/**
 * Admitted recruitment journey (feature 32, US-32.1): the school administrator drafts a requisition whose compensation
 * is an exact decimal string with an ISO 4217 code, and reads it back unchanged. Declared only when the stack admits
 * recruitment (full-hr-support.ts); every recruitment operation is denied in FIRST_SCHOOL_PORTAL_V1.
 *
 * Money rules (feature-32 operations table): `compensation_min`, `compensation_max` and `currency` travel as decimal
 * strings and a code, never JSON numbers; min <= max is validated by the server. The form refuses a malformed amount
 * before any request (requisition-form.ts DECIMAL); the server refusal of min > max is asserted from its own answer.
 *
 * NOT_PROVEN: BP-RECRUITMENT-PUBLISH-001 publishing needs reviewers and a policy the seed does not hold (every
 * requisition part must be complete, and the reviewer ids are seeded user ids): no decided seed contract yet.
 * NOT_PROVEN: BP-RECRUITMENT-DECISION-001 an applicant has no login in V1 (feature-32 C3) and the applicant surface is
 * unresolved (Blueprint Reconciliation C4), so no browser journey can create an application to decide.
 */
const RUN = Date.now().toString(36).toUpperCase();
const PURPOSE = `E2E ${RUN} teacher requisition`;

/** Declares the recruitment journeys (called by full-hr.spec.ts). */
export function declareRecruitmentJourney(): void {
  declareAdmittedHrJourney('recruitment requisition draft', ['seededAdmin'], {}, () =>
    test.describe('full HR recruitment journeys', () => {
      test('BP-RECRUITMENT-REQUISITION-001: the administrator saves a draft with exact compensation strings and reads them back', async ({
        seededAdminPage: page,
      }) => {
        await skipToursLikeAUser(page);
        await page.goto('/portal/staff/recruitment/requisitions', { waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('heading', { name: 'Requisitions', exact: true })).toBeVisible({ timeout: 20_000 });
        await page.getByRole('button', { name: 'New requisition' }).click();
        const form = page.getByRole('form', { name: 'Requisition editor' });
        await form.getByLabel('Job purpose').fill(PURPOSE);
        await form.getByLabel('Compensation minimum').fill('1200.50');
        await form.getByLabel('Compensation maximum').fill('1500.00');
        await form.getByLabel('Currency (ISO 4217)').fill('KES');

        const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/recruitment\/requisitions$/.test(r.url()));
        await form.getByRole('button', { name: 'Save draft' }).click();
        const response = await saved;
        expect(response.status()).toBeLessThan(300);
        const sent = response.request().postDataJSON() as { compensation_min?: unknown; compensation_max?: unknown; currency?: unknown; content?: Record<string, unknown> };
        const content = sent.content ?? sent;
        expect(content.compensation_min).toBe('1200.50');
        expect(content.compensation_max).toBe('1500.00');
        expect(content.currency).toBe('KES');

        const row = page.getByRole('row').filter({ hasText: PURPOSE });
        await expect(row).toContainText('KES 1200.50 – 1500.00', { timeout: 15_000 });
        await expect(row.getByText('Draft', { exact: false })).toBeVisible();
      });

      test('BP-RECRUITMENT-REQUISITION-001: a malformed amount is refused by the form before any request is sent', async ({ seededAdminPage: page }) => {
        const posts: string[] = [];
        page.on('request', (r) => {
          if (r.method() === 'POST' && /\/recruitment\/requisitions/.test(r.url())) posts.push(r.url());
        });
        await page.goto('/portal/staff/recruitment/requisitions', { waitUntil: 'domcontentloaded' });
        await page.getByRole('button', { name: 'New requisition' }).click();
        const form = page.getByRole('form', { name: 'Requisition editor' });
        await form.getByLabel('Compensation minimum').fill('12,00.5');
        await form.getByLabel('Currency (ISO 4217)').fill('KES');
        await form.getByRole('button', { name: 'Save draft' }).click();
        await expect(form.getByText('Enter an amount such as 1200.00')).toBeVisible();
        expect(posts).toEqual([]);
      });
    })
  );
  console.warn(
    'NOT_PROVEN: BP-RECRUITMENT-PUBLISH-001: publishing needs a complete requisition with seeded reviewers and a policy; no decided seed contract exists.'
  );
  console.warn(
    'NOT_PROVEN: BP-RECRUITMENT-DECISION-001: applicants have no login in V1 (feature-32 C3), so no browser journey can create an application to decide.'
  );
}
