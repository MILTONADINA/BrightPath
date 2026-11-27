import { test, expect } from './auth.fixture';
import { expectAuthenticatedView } from './authenticated-view';
import { declareOpsBJourney, opsBFixture } from './full-school-ops-b-gate';

/**
 * Conduct and due process (feature 60) in the portal: case list and detail, the protective
 * measure panel and the hearing fair-process checklist. The portal has no report intake screen
 * (intake is a native, encrypted-draft operation, FR-018), so the intake and appeal ceremonies
 * are not journeys here. Read-only except the hearing receipts, which go to a hearing the seed
 * makes fresh for every run.
 *
 * Copy comes from src/pages/conduct/conduct-copy.ts and fair-process.ts.
 */
const INCIDENT = opsBFixture('E2E_CONDUCT_INCIDENT_ID');
const ALLEGATION = opsBFixture('E2E_CONDUCT_ALLEGATION_ID');
const HEARING = opsBFixture('E2E_CONDUCT_HEARING_ID');
const CASE_REF = `Case ${INCIDENT.slice(0, 8).toUpperCase()}`;
const CASE_PATH = `/admin/conduct/cases/${INCIDENT}?allegation=${ALLEGATION}`;
const HEARING_PATH = `/admin/conduct/hearings/${HEARING}?case=${INCIDENT}`;

const NOTICE_BLOCKED =
  'This hearing cannot be finalized: accessible notice has not been recorded yet.';
const RESPONSE_BLOCKED =
  'This hearing cannot be finalized: the learner has not been recorded as present, or as absent after accessible notice. Absence is never taken as a waiver.';

export function declareConductJourneys(): void {
  declareOpsBJourney(
    'conduct cases',
    { E2E_CONDUCT_INCIDENT_ID: INCIDENT, E2E_CONDUCT_ALLEGATION_ID: ALLEGATION },
    () =>
      test.describe('school operations B: conduct cases', () => {
        test('BP-BLUEPRINT-0734-001 / BP-BLUEPRINT-0741-001: the case list names the report an allegation, not a finding, and the school administrator never holds every purpose partition', async ({
          seededAdminPage: page,
        }) => {
          await page.goto('/admin/conduct/cases', { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(page, '/admin/conduct/cases', /^conduct cases$/i);

          const row = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: CASE_REF }) });
          await expect(row).toBeVisible({ timeout: 15_000 });
          await expect(row.getByText('Allegation - not a finding')).toBeVisible();
          // FR-008: school-admin roles gain no universal access; a withheld partition is a locked row.
          await expect(row.getByText(/^You do not have access to .* information for this case\.$/).first()).toBeVisible();

          await row.getByRole('link', { name: `Open case: ${CASE_REF}` }).click();
          await expectAuthenticatedView(page, `/admin/conduct/cases/${INCIDENT}`, new RegExp(`^${CASE_REF}$`, 'i'));
          // The summary starts from the allegation label; nothing on the page calls the learner guilty.
          await expect(page.getByLabel('Case summary').getByText('Allegation - not a finding')).toBeVisible({
            timeout: 15_000,
          });
          await expect(page.getByText(/\bguilty\b/i)).toHaveCount(0);
        });

        test('BP-BLUEPRINT-0741-001: every locked case tab answers with the locked purpose row and shows no record', async ({
          seededAdminPage: page,
        }) => {
          await page.goto(CASE_PATH, { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(page, `/admin/conduct/cases/${INCIDENT}`, new RegExp(`^${CASE_REF}$`, 'i'));

          const locked = page.getByRole('tab', { name: /\(locked\)$/ });
          await expect(locked.first()).toBeVisible({ timeout: 15_000 });
          const count = await locked.count();
          expect(count, 'a school administrator holds no universal conduct access (FR-008)').toBeGreaterThan(0);
          for (let index = 0; index < count; index += 1) {
            await locked.nth(index).click();
            await expect(
              page.getByRole('tabpanel').getByText(/^You do not have access to .* information for this case\.$/)
            ).toBeVisible();
          }
        });

        test('BP-BLUEPRINT-0735-001: the protective measure is shown as protection with an independent review time, never as a sanction', async ({
          seededAdminPage: page,
        }) => {
          await page.goto(CASE_PATH, { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(page, `/admin/conduct/cases/${INCIDENT}`, new RegExp(`^${CASE_REF}$`, 'i'));

          const panel = page.getByRole('region', { name: 'Protective measures' });
          await expect(panel).toBeVisible({ timeout: 15_000 });
          await expect(
            panel.getByText('A protective measure keeps people safe while the case is open. It is not a sanction.')
          ).toBeVisible();
          const measures = panel.getByRole('list', { name: 'Protective measures' }).getByRole('listitem');
          await expect(measures.first()).toBeVisible({ timeout: 15_000 });
          await expect(measures.first().getByText(/^Status: /)).toBeVisible();
          await expect(measures.first().getByText(/^Independent review (in|overdue by) /)).toBeVisible();
          await expect(measures.first().getByText(/^Ends: /)).toBeVisible();
          // It is not a finding: the finding tab never lists it.
          await expect(panel.getByText(/\b(suspension|expulsion|fine)\b/i)).toHaveCount(0);
        });
      })
  );

  declareOpsBJourney(
    'conduct hearing',
    { E2E_CONDUCT_INCIDENT_ID: INCIDENT, E2E_CONDUCT_HEARING_ID: HEARING },
    () =>
      test.describe('school operations B: conduct hearing fair process', () => {
        test.describe.configure({ mode: 'serial' });

        test('BP-BLUEPRINT-0743-001: a hearing with no receipts cannot be finalized; the first missing condition is accessible notice', async ({
          seededAdminPage: page,
        }) => {
          await page.goto(HEARING_PATH, { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(page, `/admin/conduct/hearings/${HEARING}`, /^hearing checklist$/i);

          await expect(page.getByTestId('checklist-notice')).toContainText('Status: Not recorded yet', {
            timeout: 15_000,
          });
          await expect(page.getByTestId('finalize-reason')).toHaveText(NOTICE_BLOCKED);
          await expect(page.getByRole('button', { name: 'Finalize hearing' })).toBeDisabled();
        });

        test('BP-BLUEPRINT-0743-001: a notice not given in an accessible format is recorded but does not satisfy the notice condition', async ({
          seededAdminPage: page,
        }) => {
          await page.goto(HEARING_PATH, { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(page, `/admin/conduct/hearings/${HEARING}`, /^hearing checklist$/i);
          const hearingDay = await readHearingDay(page);

          await page.getByTestId('checklist-notice').getByRole('button', { name: 'Record' }).click();
          const dialog = page.getByRole('dialog', { name: 'Record a hearing receipt' });
          await dialog.getByLabel('Day the notice was delivered (school time)').fill(hearingDay);
          // The accessibility box stays unchecked: the notice was given in a format the learner cannot use.
          await dialog.getByRole('button', { name: 'Record receipt' }).click();
          await expect(dialog).toBeHidden({ timeout: 15_000 });

          await expect(
            page.getByRole('list', { name: 'Recorded receipts' }).getByText(
              `Notice delivered - not in an accessible format - delivered ${hearingDay}`
            )
          ).toBeVisible({ timeout: 15_000 });
          await expect(page.getByTestId('checklist-notice')).toContainText('Status: Not recorded yet');
          await expect(page.getByTestId('finalize-reason')).toHaveText(NOTICE_BLOCKED);
          await expect(page.getByRole('button', { name: 'Finalize hearing' })).toBeDisabled();
        });

        test('BP-BLUEPRINT-0743-001: an accessible notice satisfies notice only; the learner response is next and absence is never read as a waiver', async ({
          seededAdminPage: page,
        }) => {
          await page.goto(HEARING_PATH, { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(page, `/admin/conduct/hearings/${HEARING}`, /^hearing checklist$/i);
          const hearingDay = await readHearingDay(page);

          await page.getByTestId('checklist-notice').getByRole('button', { name: 'Record' }).click();
          const dialog = page.getByRole('dialog', { name: 'Record a hearing receipt' });
          await dialog.getByLabel('Day the notice was delivered (school time)').fill(hearingDay);
          await dialog.getByLabel(/^The notice was given in a format the learner can use/).check();
          await dialog.getByRole('button', { name: 'Record receipt' }).click();
          await expect(dialog).toBeHidden({ timeout: 15_000 });

          await expect(page.getByTestId('checklist-notice')).toContainText('Status: Recorded', { timeout: 15_000 });
          await expect(page.getByTestId('checklist-response')).toContainText('Status: Not recorded yet');
          await expect(page.getByTestId('finalize-reason')).toHaveText(RESPONSE_BLOCKED);
          await expect(page.getByRole('button', { name: 'Finalize hearing' })).toBeDisabled();

          await page.reload({ waitUntil: 'domcontentloaded' });
          await expect(page.getByTestId('checklist-notice')).toContainText('Status: Recorded', { timeout: 15_000 });
        });

        test('NOT_PROVEN: BP-BLUEPRINT-0743-FINDING-001 finalizing a hearing needs a conflict-free panel and a reasoned decision per allegation, and no seeded hearing supplies them (the learner and advocate receipts, a current conflict check and an approved proof standard are seed and policy inputs nobody has decided). Proven here only: the fair-process gate stays closed until those inputs exist', async ({
          seededAdminPage: page,
        }) => {
          await page.goto(HEARING_PATH, { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(page, `/admin/conduct/hearings/${HEARING}`, /^hearing checklist$/i);
          await expect(page.getByTestId('checklist-advocate')).toContainText('Status: Not recorded yet', {
            timeout: 15_000,
          });
          await expect(page.getByRole('button', { name: 'Finalize hearing' })).toBeDisabled();
        });
      })
  );
}

async function readHearingDay(page: import('@playwright/test').Page): Promise<string> {
  const line = page.getByText(/^Hearing day \(school time\): \d{4}-\d{2}-\d{2}$/);
  await expect(line).toBeVisible({ timeout: 15_000 });
  const text = (await line.textContent()) ?? '';
  const day = /(\d{4}-\d{2}-\d{2})$/.exec(text)?.[1];
  expect(day, 'the hearing checklist names the hearing day').toBeTruthy();
  return day as string;
}
