import { test, expect } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import { LMS_ROUTES, expectRouteDeniedByDefault } from './full-lms';

/**
 * P7 #48 browser journeys for the LMS: content, assignments, quizzes, forums, video and analytics
 * (features/feature-63 .. feature-72). Teacher journeys run as the seeded teacher; learner journeys
 * as the seeded student, whose routes are ABSENT in a release build and mounted only in a test build
 * (src/routes/release-profile-routes.ts).
 *
 * Every journey here READS or exercises client-side validation: nothing is published, submitted or
 * written, so the file needs only the seeded principals (no seeded ids) and is safe to repeat.
 *
 * What is NOT proven here, and why (each is a NOT_PROVEN test below that asserts the deny-by-default
 * behaviour the portal has today and names the undecided requirement):
 *   - assignment publish, learner submit, grade return: the /lms/assignments screen that publishes is
 *     granted to no role, and submission needs the file chain that OWNER-FILE-001 disables.
 *   - quizzes: no teacher or learner quiz route is granted; /lms/quiz-keys has no role grant.
 *   - forums: /lms/forums is granted to no role.
 *   - learner assignment, quiz and transcript screens: the student role is granted none of them.
 *
 * Seed needs: the seeded teacher, student and school administrator principals (deploy/selfhost/seed);
 * a teacher with at least one class and course is needed only for the screens to list rows, never to
 * assert a heading. Opt-in and loopback-only exactly like every list A journey (list-a-gate.ts).
 *
 * Principal: the school administrator is `seededAdminPage`, seed.sh's role-holding administrator (SYNTH_ADMIN_*
 * read from the gitignored local accounts file by auth.fixture.ts; auth-principals.ts `seededAdmin`). It is never
 * E2E_ADMIN_*: the runner exports those as the invited step-up administrator, which holds a role GRANT but no
 * user_roles row, so the portal's role-label route allowlist refuses it before the screen a journey proves, and a
 * denial observed with it would prove nothing about the feature boundary.
 * The teacher and learner journeys use `teacherPage` (seed.sh's teacher) and `studentPage` (E2E_STUDENT_*).
 */
const MATERIALS_HEADING = /course materials/i;

declareListAJourney('P7 LMS teacher journeys', ['teacher'], {}, () =>
  test.describe('P7 LMS: teacher journeys', () => {
    test.beforeEach(async ({ teacherPage: page }) => {
      await skipToursLikeAUser(page);
    });

    test('SMOKE (screen opens; proves no requirement row): the LMS dashboard opens and its New Assignment action leads to the creation form', async ({
      teacherPage: page,
    }) => {
      await page.goto(LMS_ROUTES.dashboard, { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, LMS_ROUTES.dashboard, /lms dashboard/i);
      await page.getByRole('button', { name: 'New Assignment' }).click();
      await expectAuthenticatedView(page, '/teacher/assignments/create', /create assignment/i);
    });

    test('SMOKE (screen opens; proves no requirement row): the assignment list offers Create Assignment and opens the form', async ({
      teacherPage: page,
    }) => {
      await page.goto(LMS_ROUTES.assignments, { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, LMS_ROUTES.assignments, /^assignments$/i);
      await page.getByRole('button', { name: 'Create Assignment' }).first().click();
      await expectAuthenticatedView(page, LMS_ROUTES.newAssignment, /create assignment/i);
    });

    test('SMOKE (screen opens; proves no requirement row): an empty assignment form is refused with required-field messages and stays on the form', async ({
      teacherPage: page,
    }) => {
      await page.goto(LMS_ROUTES.newAssignment, { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, LMS_ROUTES.newAssignment, /create assignment/i);
      await page.getByRole('button', { name: 'Create Assignment' }).click();
      await expect(page.getByText('Title is required')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText('Course is required')).toBeVisible();
      await expect(page.getByText('Class is required')).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(LMS_ROUTES.newAssignment);
    });

    test('SMOKE (screen opens; proves no requirement row): the teacher course materials screen opens', async ({ teacherPage: page }) => {
      await page.goto(LMS_ROUTES.materials, { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, LMS_ROUTES.materials, MATERIALS_HEADING);
    });

    test('SMOKE (screen opens; proves no requirement row): the live lessons screen lists scheduled lessons and the schedule-for-a-class section', async ({
      teacherPage: page,
    }) => {
      await page.goto(LMS_ROUTES.liveLessons, { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, LMS_ROUTES.liveLessons, /live lessons/i);
      await expect(page.getByRole('heading', { name: 'Scheduled lessons' })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('heading', { name: 'Schedule for a class' })).toBeVisible();
      await expect(
        page.getByTestId('route-non-video-alternative'),
        'every video screen keeps a non-video alternative (feature-72, accessibility)'
      ).toBeVisible();
    });

    test('SMOKE (screen opens; proves no requirement row): the teacher analytics screen opens', async ({ teacherPage: page }) => {
      await page.goto(LMS_ROUTES.analytics, { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, LMS_ROUTES.analytics, /my analytics/i);
    });

    test('SMOKE (screen opens; proves no requirement row): the teacher assessments screen opens', async ({ teacherPage: page }) => {
      await page.goto(LMS_ROUTES.assessments, { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, LMS_ROUTES.assessments, /^assessments$/i);
    });

    test('NOT_PROVEN: BP-BLUEPRINT-0650-001 forums are granted to no role, so the teacher is turned away from /lms/forums (undecided: which role may open the forum list)', async ({
      teacherPage: page,
    }) => {
      await expectRouteDeniedByDefault(page, LMS_ROUTES.forums, /discussion forums/i);
    });

    test('NOT_PROVEN: BP-BLUEPRINT-0653-001 the publish screen /lms/assignments is granted to no role, so the teacher is turned away (undecided: which role publishes from it)', async ({
      teacherPage: page,
    }) => {
      await expectRouteDeniedByDefault(page, LMS_ROUTES.lmsAssignments, /^assignments$/i);
    });

    test('NOT_PROVEN: BP-BLUEPRINT-0657-001 the quiz examiner key screen has no role grant (feature-71: deny by default)', async ({
      teacherPage: page,
    }) => {
      await expectRouteDeniedByDefault(page, LMS_ROUTES.quizKeys, /quiz/i);
    });
  })
);

declareListAJourney('P7 LMS administrator journeys', ['seededAdmin'], {}, () =>
  test.describe('P7 LMS: administrator journeys', () => {
    test.beforeEach(async ({ seededAdminPage: page }) => {
      await skipToursLikeAUser(page);
    });

    test('SMOKE (screen opens; proves no requirement row): the video provider approval screen opens and claims no active provider', async ({
      seededAdminPage: page,
    }) => {
      await page.goto(LMS_ROUTES.adminVideoProfile, { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, LMS_ROUTES.adminVideoProfile, /video lessons: provider approval/i);
      await expect(page.getByText(/video is online-only/i)).toBeVisible();
    });

    test('SMOKE (screen opens; proves no requirement row): the school administrator analytics screen opens', async ({ seededAdminPage: page }) => {
      await page.goto(LMS_ROUTES.adminAnalytics, { waitUntil: 'domcontentloaded' });
      await expectAuthenticatedView(page, LMS_ROUTES.adminAnalytics, /advanced analytics/i);
    });
  })
);

declareListAJourney('P7 LMS learner journeys', ['student'], {}, () =>
  test.describe('P7 LMS: learner journeys (routes mounted in a test build only)', () => {
    test('NOT_PROVEN: BP-BLUEPRINT-0654-001 the student role is granted no assignment screen, so /student/assignments turns the learner away (undecided: Q-07 learner self-access)', async ({
      studentPage: page,
    }) => {
      await expectRouteDeniedByDefault(page, LMS_ROUTES.studentAssignments, /my assignments/i);
    });

    test('NOT_PROVEN: BP-BLUEPRINT-0658-001 the student role is granted no quiz screen, so the learner is turned away (undecided: Q-07, feature-69 online-only quiz recovery)', async ({
      studentPage: page,
    }) => {
      await expectRouteDeniedByDefault(page, LMS_ROUTES.studentQuiz, /quiz|connection/i);
    });

    test('NOT_PROVEN: BP-BLUEPRINT-0633-001 the student role is granted no transcript screen, so the learner is turned away (undecided: Q-07)', async ({
      studentPage: page,
    }) => {
      await expectRouteDeniedByDefault(page, LMS_ROUTES.studentTranscript, /transcript/i);
    });

    test('NOT_PROVEN: BP-BLUEPRINT-0650-001 forums are granted to no role, so the learner is turned away from /lms/forums (undecided: learner forum access)', async ({
      studentPage: page,
    }) => {
      await expectRouteDeniedByDefault(page, LMS_ROUTES.forums, /discussion forums/i);
    });
  })
);
