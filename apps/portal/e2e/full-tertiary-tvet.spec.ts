import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import {
  TERTIARY_BLOCKER,
  TERTIARY_ROUTES,
  TERTIARY_SEED_KEYS,
  openTertiaryScreen,
  tertiarySeed,
  tertiarySeedRequirements,
} from './full-tertiary-tvet-helpers';

/**
 * P7 #48: browser journeys for tertiary and TVET institutions: admission, registration, timetable,
 * examinations, GPA/standing and completion. Every test drives the real portal screen as the school
 * administrator principal and asserts only what the screen's own source and the feature spec state.
 *
 * Specs: features/feature-84 (admission, progression), -88 (registration), -89 (timetable), -87
 * (examination), -90 (transcript/GPA), -91 (competency), -92 (placement).
 *
 * Declared only when E2E_LIST_A_JOURNEYS=true, the portal is on loopback, the seeded administrator's credentials exist and the
 * tertiary seed values below are supplied (list-a-gate.ts). Otherwise one NOT VERIFIED line names the gap.
 *
 * NOT_PROVEN, every journey, for the same reasons: see TERTIARY_BLOCKER. In addition:
 *   - No tertiary principal (registrar, lecturer, TVET instructor) is seeded; the administrator is the only
 *     usable principal and which tertiary routes it reaches is decided by the server's admitted operations
 *     (FR-010 BP-UX-WORKFLOW-SURFACE-001: tertiary_tvet entries stay absent until admitted). Whether the
 *     administrator is admitted to each operation is undecided, so no test asserts a refusal or a success
 *     of a write.
 *   - Registration commit (BP-BLUEPRINT-0507-001), exam publication, GPA values and competency awards are
 *     writes or computed values whose approved policy (scale, weights, rounding, pass mark) is undecided
 *     (LB-07-ACADEMIC: never invented), so no value is asserted.
 *
 * Principal: the school administrator is `seededAdminPage`, seed.sh's role-holding administrator (SYNTH_ADMIN_*
 * read from the gitignored local accounts file by auth.fixture.ts; auth-principals.ts `seededAdmin`). It is never
 * E2E_ADMIN_*: the runner exports those as the invited step-up administrator, which holds a role GRANT but no
 * user_roles row, so the portal's role-label route allowlist refuses it before the screen a journey proves, and a
 * denial observed with it would prove nothing about the feature boundary.
 */
const needs = (...keys: Parameters<typeof tertiarySeedRequirements>[0]) => tertiarySeedRequirements(keys);
const tenantFlag = TERTIARY_SEED_KEYS.tenant;

declareListAJourney('tertiary and TVET', ['seededAdmin'], needs(tenantFlag), () =>
  test.describe('tertiary and TVET journeys', () => {
    test(`NOT_PROVEN: BP-BLUEPRINT-0546-001 admission decision (${TERTIARY_BLOCKER}). Proven here only: the reviewer reaches the admissions queue, sees the applications table and the programme/status/conflict filters, and no decision is offered without opening an application`, async ({
      seededAdminPage: page,
    }) => {
      await openTertiaryScreen(page, TERTIARY_ROUTES.admissions, /^admissions queue$/i);
      await expect(page.getByText('Applications awaiting a human, conflict-checked decision.')).toBeVisible();
      const filters = page.getByRole('form', { name: 'Filters' });
      for (const label of ['Programme', 'Status', 'My conflicts']) {
        await expect(filters.getByLabel(label)).toBeVisible();
      }
      await expect(page.getByRole('button', { name: /^(admit|reject|approve)$/i })).toHaveCount(0);
    });

    test(`NOT_PROVEN: BP-BLUEPRINT-0507-001 course registration commit (${TERTIARY_BLOCKER}; the commit is a write under an undecided fee and load policy). Proven here only: the registration screen shows the registered-courses summary and the list, never a pre-filled schedule`, async ({
      seededAdminPage: page,
    }) => {
      await openTertiaryScreen(page, TERTIARY_ROUTES.registration, /^course registration$/i);
      await expect(page.getByText('Registered Courses', { exact: true })).toBeVisible();
      await expect(page.getByText('My Registered Courses')).toBeVisible();
    });

    test(`NOT_PROVEN: BP-BLUEPRINT-0514-001 timetable projection (${TERTIARY_BLOCKER}; the allocation policy personal_registration or fixed_cohort is school policy, LB-07). Proven here only: the timetable view opens as a product view`, async ({
      seededAdminPage: page,
    }) => {
      await openTertiaryScreen(page, TERTIARY_ROUTES.timetable, /timetable/i);
    });

    test(`NOT_PROVEN: BP-BLUEPRINT-0563-001 exam scheduling (${TERTIARY_BLOCKER}). Proven here only: the exams home states that exam information is online only and is not saved on this device, and the exam timetable builder asks for an exam period before showing any schedule`, async ({
      seededAdminPage: page,
    }) => {
      await openTertiaryScreen(page, TERTIARY_ROUTES.exams, /^exams$/i);
      await expect(page.getByRole('status').filter({ hasText: /online only|offline/i }).first()).toBeVisible();
      await openTertiaryScreen(page, TERTIARY_ROUTES.examTimetable, /exam timetable builder/i);
      await expect(page.getByText('Choose an exam period to see its timetable.')).toBeVisible();
    });

    test(`NOT_PROVEN: BP-BLUEPRINT-0550-001 standing and GPA (${TERTIARY_BLOCKER}; the GPA scale, weights and rounding are undecided, LB-07-ACADEMIC). Proven here only: standing is never derived from a GPA, so before a learner is chosen the screen shows no standing and asks for a learner, and the progression screen states a grade average alone creates no decision`, async ({
      seededAdminPage: page,
    }) => {
      await openTertiaryScreen(page, TERTIARY_ROUTES.gpa, /^academic standing$/i);
      await expect(page.getByText('Standing is never set from a GPA.')).toBeVisible();
      await expect(page.getByText('Choose a learner')).toBeVisible();
      await openTertiaryScreen(page, TERTIARY_ROUTES.progression, /^progression$/i);
      await expect(page.getByText(/A grade average\s+alone never creates a decision/)).toBeVisible();
    });

    test(`NOT_PROVEN: BP-BLUEPRINT-0553-001 graduation completion (${TERTIARY_BLOCKER}). Proven here only: awards, clearances, ceremonies and certificates are presented as separate records`, async ({
      seededAdminPage: page,
    }) => {
      await openTertiaryScreen(page, TERTIARY_ROUTES.graduation, /^graduation$/i);
      await expect(page.getByText(/Awards, clearances, ceremonies, certificates and alumni invitations are separate\s+records/)).toBeVisible();
    });
  })
);

declareListAJourney(
  'TVET competency completion',
  ['seededAdmin'],
  needs(tenantFlag, TERTIARY_SEED_KEYS.learner, TERTIARY_SEED_KEYS.tvetProgramme),
  () =>
    test.describe('TVET competency completion journey', () => {
      test(`NOT_PROVEN: BP-BLUEPRINT-0610-001 competency states (${TERTIARY_BLOCKER}; the accreditor vocabulary and pass rule are undecided). Proven here only: with no learner and programme the summary asks for both and shows no invented denominator, and with the seeded pair it lists the programme's units`, async ({
        seededAdminPage: page,
      }) => {
        await openTertiaryScreen(page, TERTIARY_ROUTES.competencySummary, /^competency summary$/i);
        await expect(page.getByText('Enter a learner and a programme to see competency progress.')).toBeVisible();
        await expect(page.getByText('Total Units')).toHaveCount(0);

        await page.getByLabel('Learner ID').fill(tertiarySeed(TERTIARY_SEED_KEYS.learner));
        await page.getByLabel('Programme ID').fill(tertiarySeed(TERTIARY_SEED_KEYS.tvetProgramme));
        await expect(page.getByText('Total Units')).toBeVisible({ timeout: 15_000 });
        await expect(page.getByText('Competency Units', { exact: true })).toBeVisible();
      });

      test(`NOT_PROVEN: BP-BLUEPRINT-0616-001 competency award (${TERTIARY_BLOCKER}; the award rule belongs to the award authority). Proven here only: the awards screen opens and asks for a learner before showing eligibility`, async ({
        seededAdminPage: page,
      }) => {
        await openTertiaryScreen(page, TERTIARY_ROUTES.competencyAwards, /^competency awards$/i);
        await expect(page.getByLabel('Learner ID')).toBeVisible();
      });
    })
);
