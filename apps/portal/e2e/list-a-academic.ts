import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import { declareEnrolmentCreationJourney } from './list-a-enrolment';
import type { Page } from '@playwright/test';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A academic setup journeys, in the order a school
 * is set up: calendar/terms, grade levels, subjects, cohorts/classes, teacher
 * assignment. Every test drives the real portal screen and asserts the
 * screen's own answer, read back after a reload. Nothing calls the API
 * directly to fake a step. Synthetic data only: names and codes carry an E2E
 * prefix and the run id.
 *
 * Holder: school_administrator holds all five operations
 * (backend/src/auth/role-grants/first-school-role.catalogue.ts); the principal
 * is `admin` (seed.sh SYNTH_ADMIN, label `admin`). The journeys reuse the
 * worker's shared administrator session (auth-principals.ts usesSharedSession).
 *
 * Declared by list-a-learners.spec.ts (declareAcademicSetupJourneys), not by a
 * spec file of their own: one spec file is one worker and one administrator
 * sign-in, and the administrator's sign-in budget (FR-002/FR-006, 5 per
 * identifier per 900 s) allows at most three list A spec files that sign it in
 * (harness.check.ts). The academic record is the one the learner journeys of
 * that file enrol into, so they share its sign-in.
 *
 * Portal reachability (presentation only; the backend authorizes every call):
 * roles-admin.ts offers /academic/calendar-versions, /academic/cohort-versions,
 * /academic/staff-assignments and, under '/settings',
 * /settings/locale-policy/{level-structures,subjects}; navOperationBindings.ts
 * binds each to its operation.
 *
 * Every request each screen sends was checked against backend/openapi.json on
 * this tree: GET/POST /academic/calendars, GET /academic/calendars/:id/validation,
 * POST /academic/calendars/:id/publish, GET/POST /academic/cohorts,
 * GET/POST /academic/assignments, GET/POST /academic/level-structures,
 * GET/POST /academic/subject-versions and GET /settings/locale-policy. Success
 * bodies are the `{ success, data }` envelope; refusals the canonical
 * `{ error: { code } }` envelope.
 *
 * NOT_PROVEN, each for a reason on the backend or seed side:
 *   BP-ACADEMIC-LEVEL-001, BP-ACADEMIC-SUBJECT-001
 *     every feature-24 route is behind LocalePolicyAdmissionGuard and no
 *     operation is admitted (backend/src/locale-policy/
 *     locale-policy-operations.catalogue.ts:11-14, `admitted: false` on every
 *     LOCALE_LEVEL_STRUCTURE_* and LOCALE_SUBJECT_* row), so every call answers
 *     404 RELEASE.OPERATION.DISABLED. These tests prove only that the
 *     administrator reaches each screen and sees that disabled state. This is
 *     intentional, not an admission oversight: feature-24-locale-policy.md:350
 *     reserves the pending applicability dispositions to the owner; PROFILE-R2
 *     items 11/12 (:97-138) leave AC-005/006 open for both rows.
 *   (BP-ACADEMIC-COHORT-001 and BP-ACADEMIC-ASSIGNMENT-001 were titled NOT_PROVEN on
 *   ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE, recorded when the backend read `tenants.type`
 *   ('standalone' in deploy/selfhost/seed/synthetic-seed.sql) as the institution level. The
 *   backend reads the request school's `schools.level` (academic-institution-model.helper.ts,
 *   commit 590ee3807b) and the seeded school is 'secondary', a school institution level, and
 *   both journeys passed on staging under the old title (run-130819, fourth run run-113822).
 *   Reviewed against feature 31: FR-005 (a cohort in exactly one academic period with a valid
 *   level and capacity) is what the cohort journey publishes and reads back; the assignment
 *   journey is the profile row 19 outcome (staff assignment to subject/cohort/period). Their
 *   revalidation and denial cases (feature 31 FR-001/FR-002) are covered by backend specs, not
 *   by these journeys. Retitled as positive journeys 2026-11-27.)
 *   BP-ACADEMIC-CALENDAR-001 is proven by its journey (no NOT_PROVEN title):
 *     draft one term, publish after the validation check and the confirmation
 *     dialog, and read the version back as Published (in force) after a
 *     reload. The overlap, invalid-date and concurrent-edit cases of FR-003
 *     are covered by the portal unit tests of the same page and the backend
 *     record-boundary specs, not by this journey.
 */
const RUN = Date.now().toString(36).toUpperCase();
const COHORT_NAME = `E2E ${RUN} cohort`;
const SUBJECT_CODE = `E2E-${RUN}`;

/**
 * Fixed ids of the synthetic seed (deploy/selfhost/seed/synthetic-seed.sql,
 * pg_temp.bp_uuid(kind, n)): academic year 1 (start today-60, end today+260 at
 * seed time), staff 3 (the seeded teacher, hired 2026-01-05) and the active
 * grade level code of grade level 1. Non-secret seed rows.
 */
const SEEDED = {
  academicYearId: '5e1f0003-0000-4000-8000-000000000001',
  teacherStaffId: '5e1f000f-0000-4000-8000-000000000003',
  gradeLevelCode: 'G7',
} as const;

/** A calendar day `offset` days from today (UTC), as YYYY-MM-DD. */
function day(offset: number): string {
  return new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
}

/** The refusal a school-model write must not meet at the seeded secondary school (academic-institution-model.helper.ts). */
const INSTITUTION_MODEL_REFUSAL =
  'ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE must not answer: the seeded school leaf is level secondary (schools.level)';

/** Opens one academic setup screen as the signed-in principal and asserts the product view. */
async function openAcademicScreen(page: Page, path: string, heading: RegExp): Promise<void> {
  await skipToursLikeAUser(page);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, path, heading);
}

/** The academic setup failure notice names the failure class in its alert title. */
const refusalTitle = (page: Page, title: string) =>
  page.getByRole('alert').filter({ hasText: title }).first();

/** Picks the option that carries the server's id; nothing is typed (FR-005.b). */
async function chooseById(page: Page, field: string, id: string): Promise<void> {
  await page.getByRole('combobox', { name: field, exact: true }).click();
  await page.locator(`[role="option"][data-value="${id}"]`).click();
}

async function showCalendarYear(page: Page): Promise<void> {
  await chooseById(page, 'Academic year', SEEDED.academicYearId);
}

/** Values one journey hands to the next (serial order). */
let calendarVersionId = '';
let cohortVersionId = '';

function requireId(value: string, what: string): string {
  expect(value, `the earlier journey recorded no ${what}`).toMatch(/^[0-9a-f-]{36}$/);
  return value;
}

/** The administrator's academic setup journeys (list A rows 15-19), in the sign-in of the declaring spec. */
export function declareAcademicSetupJourneys(): void {
  declareListAJourney('academic setup', ['admin'], {}, () =>
    test.describe('list A academic setup journeys', () => {
      test.describe.configure({ mode: 'serial' });

      test(`BP-ACADEMIC-CALENDAR-001: the administrator drafts one term for the seeded academic year, publishes the draft after confirming, and after a reload the version reads Published (in force)`, async ({
        adminPage: page,
      }) => {
        test.setTimeout(60_000);
        await openAcademicScreen(page, '/academic/calendar-versions', /school calendar versions/i);
        await showCalendarYear(page);
        const draftForm = page.getByRole('form', { name: 'Draft a new version' });
        await expect(draftForm).toBeVisible({ timeout: 15_000 });
        await page
          .getByLabel(/^Terms, one per line/)
          .fill(`E2E ${RUN} term, ${day(-14)}, ${day(14)}`);
        await page.getByRole('button', { name: 'Save draft' }).click();

        const saved = page.getByText(/^Draft saved as version (\d+)\./);
        await expect(saved.or(page.getByRole('alert').first())).toBeVisible({ timeout: 15_000 });
        await expect(refusalTitle(page, 'Not available for this institution type'), INSTITUTION_MODEL_REFUSAL).toHaveCount(0);
        await expect(refusalTitle(page, 'Check the details')).toHaveCount(0);
        const versionNo = /version (\d+)/.exec((await saved.textContent()) ?? '')?.[1] ?? '';
        expect(versionNo).toMatch(/^\d+$/);
        calendarVersionId = (await page.getByTestId(`calendar-version-id-${versionNo}`).textContent()) ?? '';

        await page.getByRole('button', { name: `Publish version ${versionNo}` }).click();
        const dialog = page.getByRole('dialog', { name: `Publish calendar version ${versionNo}?` });
        await dialog.getByRole('button', { name: 'Publish', exact: true }).click();
        await expect(page.getByText(`Version ${versionNo} published.`, { exact: false })).toBeVisible({
          timeout: 15_000,
        });

        // Read back: after a reload the published version is the one in force.
        await page.reload({ waitUntil: 'domcontentloaded' });
        await showCalendarYear(page);
        await expect(
          page.getByRole('heading', { name: `Version ${versionNo}: Published (in force)` }),
        ).toBeVisible({ timeout: 15_000 });
        requireId(calendarVersionId, 'calendar version');
      });

      test('BP-ACADEMIC-LEVEL-001: NOT_PROVEN (owner-only AC-005/006 dispositions remain open: PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:97-104; feature-24-locale-policy.md:350 forbids activation). The level screen shows the release-disabled state', async ({
        adminPage: page,
      }) => {
        await openAcademicScreen(page, '/settings/locale-policy/level-structures', /^level structure$/i);
        await expect(page.getByText('This setting is not available for your school yet.').first()).toBeVisible({
          timeout: 15_000,
        });
        await expect(page.getByRole('button', { name: 'Save level structure' })).toHaveCount(0);
      });

      test('BP-ACADEMIC-SUBJECT-001: NOT_PROVEN (owner-only AC-005/006 dispositions remain open: PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:122-138; feature-24-locale-policy.md:350 forbids activation). The subjects screen shows the release-disabled state', async ({
        adminPage: page,
      }) => {
        await openAcademicScreen(page, '/settings/locale-policy/subjects', /^subjects$/i);
        await expect(page.getByText('This setting is not available for your school yet.').first()).toBeVisible({
          timeout: 15_000,
        });
        await expect(page.getByRole('button', { name: 'Create subject' })).toHaveCount(0);
      });

      test('BP-ACADEMIC-COHORT-001: the administrator publishes a cohort at grade level G7 with capacity 30 in the published calendar version of the secondary school (no institution-model refusal), and after a reload it is listed as version 1', async ({
        adminPage: page,
      }) => {
        const calendar = requireId(calendarVersionId, 'published calendar version');
        await openAcademicScreen(page, '/academic/cohort-versions', /classes and cohorts/i);
        await chooseById(page, 'Published calendar version', calendar);
        await page.getByLabel('Cohort name').fill(COHORT_NAME);
        await page.getByLabel('Grade level code').fill(SEEDED.gradeLevelCode);
        await page.getByLabel('Capacity').fill('30');
        await page.getByRole('button', { name: 'Publish cohort' }).click();

        const published = page.getByText(`Cohort ${COHORT_NAME} published as version 1.`);
        await expect(published.or(page.getByRole('alert').first())).toBeVisible({ timeout: 15_000 });
        await expect(refusalTitle(page, 'Not available for this institution type'), INSTITUTION_MODEL_REFUSAL).toHaveCount(0);
        await expect(published).toBeVisible();

        // Read back after a reload: the cohort is a current published cohort of this school.
        await page.reload({ waitUntil: 'domcontentloaded' });
        const row = page.getByRole('table', { name: 'Published cohorts' }).getByRole('row').filter({ hasText: COHORT_NAME });
        await expect(row).toBeVisible({ timeout: 15_000 });
        await expect(row).toContainText(SEEDED.gradeLevelCode);
        await expect(row).toContainText('30');
        await expect(row.getByRole('cell').nth(3), 'the Version column').toHaveText('1');
        cohortVersionId = ((await row.locator('code').textContent()) ?? '').trim();
        requireId(cohortVersionId, 'cohort version');
      });

      test('BP-ACADEMIC-ASSIGNMENT-001: the administrator assigns the seeded teacher to a subject of that published cohort from today, open-ended, and after a reload the assignment is listed as version 1', async ({
        adminPage: page,
      }) => {
        const cohort = requireId(cohortVersionId, 'published cohort version');
        await openAcademicScreen(page, '/academic/staff-assignments', /teaching assignments/i);
        await chooseById(page, 'Staff member', SEEDED.teacherStaffId);
        await chooseById(page, 'Published cohort version', cohort);
        await page.getByLabel('Subject code').fill(SUBJECT_CODE);
        await page.getByLabel('First day (YYYY-MM-DD)').fill(day(0));
        await page.getByRole('button', { name: 'Save assignment' }).click();
        await expect(page.getByText(`Assignment for ${SUBJECT_CODE} saved as version 1, from ${day(0)}.`)).toBeVisible({
          timeout: 15_000,
        });

        await page.reload({ waitUntil: 'domcontentloaded' });
        const row = page
          .getByRole('table', { name: 'Current assignments' })
          .getByRole('row')
          .filter({ hasText: SUBJECT_CODE });
        await expect(row).toBeVisible({ timeout: 15_000 });
        await expect(row).toContainText(SEEDED.teacherStaffId);
        await expect(row).toContainText(cohort);
        await expect(row).toContainText('Open-ended');
      });

      declareEnrolmentCreationJourney(() => ({
        cohortName: COHORT_NAME,
        cohortVersionId: requireId(cohortVersionId, 'published cohort version'),
        calendarVersionId: requireId(calendarVersionId, 'published calendar version'),
      }));
    })
  );
}
