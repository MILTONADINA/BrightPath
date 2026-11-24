import { test, expect, forgetSession, submitPasswordSignIn } from './auth.fixture';
import { declareListAJourney, listAFixture } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journey: session revocation of a NAMED
 * principal (BP-SESSION-REVOKE-001 scope (b), SUBSET_REVIEW_V2 line 50).
 *
 * Portal control: /admin/role-grants -> "Sign a person out everywhere"
 * (PrincipalSessionRevokePanel) -> POST /security/sessions/:userId/revoke-all.
 * The teacher signs in in its own browser context first; after the
 * administrator's revocation its next protected navigation must land on the
 * sign-in page. Scope (a), the caller's own sign-out, is auth.spec.ts AUTH-02.
 *
 *   E2E_SESSION_TARGET_NAME   display name of the teacher principal
 *                             (E2E_TEACHER_*, or seed.sh's SYNTH_TEACHER_*) as the
 *                             school staff lookup lists it
 */
const TARGET_NAME = listAFixture('E2E_SESSION_TARGET_NAME');

declareListAJourney(
  'session revocation of a named principal',
  ['admin', 'teacher'],
  { E2E_SESSION_TARGET_NAME: TARGET_NAME },
  () =>
    test.describe('list A session revocation journeys', () => {
      test('BP-SESSION-REVOKE-001 (named principal): the administrator signs the teacher out everywhere; the teacher loses protected access', async ({
        adminPage: page,
        browser,
      }) => {
        const teacherContext = await browser.newContext();
        try {
          const teacher = await teacherContext.newPage();
          await submitPasswordSignIn(teacher, 'teacher');
          await teacher.waitForURL((url) => !url.pathname.startsWith('/auth'), { timeout: 30_000 });
          await teacher.goto('/teacher/home', { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(teacher, '/teacher/home', /./);

          await page.goto('/admin/role-grants', { waitUntil: 'domcontentloaded' });
          await expectAuthenticatedView(page, '/admin/role-grants', /school access/i);
          const panel = page.getByRole('region', { name: 'Sign a person out everywhere' });
          await expect(panel).toBeVisible({ timeout: 15_000 });
          await panel.getByLabel('Find a person to sign out').fill(TARGET_NAME);
          // exact: the search field 'Find a person to sign out' also contains this label text.
          const person = panel.getByLabel('Person to sign out', { exact: true });
          await expect(person.getByRole('option', { name: TARGET_NAME })).toHaveCount(1, { timeout: 15_000 });
          await person.selectOption({ label: TARGET_NAME });
          await panel.getByRole('button', { name: 'Sign out of all sessions' }).click();
          await page
            .getByRole('dialog', { name: `Sign ${TARGET_NAME} out everywhere?` })
            .getByRole('button', { name: 'Confirm sign-out' })
            .click();
          await expect(
            panel.getByRole('alert').filter({ hasText: `Sessions of ${TARGET_NAME} ended` })
          ).toBeVisible({ timeout: 15_000 });
          await expect(panel.getByText(/^Sessions were not confirmed as ended/)).toHaveCount(0);
          // The server ended every session of the teacher, including the one other journeys reuse: drop it, so the
          // next teacher journey signs in fresh instead of restoring a session the server has already refused.
          forgetSession('teacher');

          // The teacher's existing session no longer opens a protected route.
          await teacher.goto('/teacher/home', { waitUntil: 'domcontentloaded' });
          await teacher.waitForURL((url) => url.pathname.startsWith('/auth'), { timeout: 30_000 });
        } finally {
          await teacherContext.close();
        }
      });
    })
);
