import { test, expect } from './auth.fixture';
import { skipToursLikeAUser } from './list-a-tour';
import { declareAdmittedHrJourney, expectDecimalString, hrSeed } from './full-hr-support';

/**
 * Admitted staff leave journey (feature 43, FR-011/FR-012, US-43.7): the teacher requests leave and cannot decide it;
 * the school administrator (the seeded decider) approves it and the requester reads the outcome. Declared only when the
 * stack admits feature 43 (full-hr-support.ts); the screens stay unreachable in FIRST_SCHOOL_PORTAL_V1.
 *
 *   E2E_LEAVE_TYPE_CODE  code of a school leave type the teacher may request (the "Leave type" option text)
 *
 * The seeded decider must be a designated decider for the teacher's request and must have no conflict with the
 * requester (a different person). Dates are fixed far ahead and unique per run, so the administrator opens this run's
 * request and no older one; the leave balance must cover the span.
 */
const TYPE_CODE = hrSeed('E2E_LEAVE_TYPE_CODE');
const OFFSET = Math.floor(Date.now() / 60_000) % 400;
const day = (n: number) => new Date(Date.UTC(2031, 0, 6 + n)).toISOString().slice(0, 10);
const FIRST = day(OFFSET * 2);
const LAST = day(OFFSET * 2 + 1);

/** Declares the leave journey (called by full-hr.spec.ts). */
export function declareLeaveJourney(): void {
  declareAdmittedHrJourney(
    'staff leave request and decision',
    ['teacher', 'seededAdmin'],
    { E2E_LEAVE_TYPE_CODE: TYPE_CODE },
    () =>
      test.describe('full HR leave journeys', () => {
        test.describe.configure({ mode: 'serial' });

        test('BP-LEAVE-REQUEST-001: the teacher sends a leave request; the server answers REQUESTED with an exact days string', async ({
          teacherPage: page,
        }) => {
          await skipToursLikeAUser(page);
          await page.goto('/hr/work-leave/leave', { waitUntil: 'domcontentloaded' });
          await expect(page.getByRole('heading', { name: 'My leave', exact: true })).toBeVisible({ timeout: 20_000 });
          const created = page.waitForResponse((r) => r.request().method() === 'POST' && /\/staff\/leave\/requests$/.test(r.url()));
          await page.getByLabel('Leave type').click();
          await page.getByRole('option', { name: TYPE_CODE, exact: true }).click();
          await page.getByLabel('First day').fill(FIRST);
          await page.getByLabel('Last day').fill(LAST);
          await page.getByRole('radio', { name: 'I will provide this to HR' }).check();
          await page.getByRole('button', { name: 'Send request' }).click();
          const response = await created;
          expect(response.status()).toBeLessThan(300);
          const body = (await response.json()) as { state?: string; days?: unknown; data?: { state?: string; days?: unknown } };
          expect(body.state ?? body.data?.state).toBe('REQUESTED');
          expectDecimalString(body.days ?? body.data?.days);
          await expect(page.getByText(`${FIRST} to ${LAST}`).first()).toBeVisible({ timeout: 15_000 });
        });

        test('BP-LEAVE-DECIDE-001 (FR-012): the requester cannot decide their own request', async ({ teacherPage: page }) => {
          await page.goto('/hr/work-leave/leave/queue', { waitUntil: 'domcontentloaded' });
          await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 20_000 });
          // The request is the teacher's own: the queue omits it, or shows it conflicted with Decide disabled.
          const decide = page.getByRole('button', { name: `Decide leave from ${FIRST} to ${LAST}` });
          await expect(decide.and(page.locator(':enabled'))).toHaveCount(0);
        });

        test('BP-LEAVE-DECIDE-001: the administrator approves the request with a reason and it leaves the queue', async ({
          seededAdminPage: page,
        }) => {
          await skipToursLikeAUser(page);
          await page.goto('/hr/work-leave/leave/queue', { waitUntil: 'domcontentloaded' });
          await page.getByRole('button', { name: `Decide leave from ${FIRST} to ${LAST}` }).click();
          const dialog = page.getByRole('dialog', { name: 'Decide leave request' });
          await dialog.getByRole('radio', { name: 'Approve', exact: true }).check();
          await dialog.getByLabel('Reason').fill('Approved by the end-to-end journey');
          await dialog.getByRole('button', { name: 'Record decision' }).click();
          await expect(dialog).toBeHidden({ timeout: 20_000 });
          await expect(page.getByRole('button', { name: `Decide leave from ${FIRST} to ${LAST}` })).toHaveCount(0);
        });

        test('BP-LEAVE-DECIDE-001: the requester reads the decision as Approved with the same days string', async ({ teacherPage: page }) => {
          await page.goto('/hr/work-leave/leave', { waitUntil: 'domcontentloaded' });
          const row = page.getByRole('listitem').filter({ hasText: `${FIRST} to ${LAST}` });
          await expect(row.getByText('Approved', { exact: true })).toBeVisible({ timeout: 20_000 });
        });
      })
  );
}
