import { test, expect } from './auth.fixture';
import { declareListAJourney, listAFixture } from './list-a-gate';
import { expectAuthenticatedView } from './authenticated-view';
import { skipToursLikeAUser } from './list-a-tour';
import { completeStepUp, stepUpDialog, STEP_UP_JOURNEY_TIMEOUT_MS } from './list-a-step-up';
import { readInAppLink } from './list-a-in-app-link';
import type { Locator, Page } from '@playwright/test';
import { BUDGET_PACING_TIMEOUT_MS, paceListABudget } from './list-a-budget-pacing';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A people journeys: staff invitations (issue and
 * revoke) and single-learner onboarding. Declared by list-a-learners.spec.ts
 * (declarePeopleJourneys), not by a spec file of their own: one spec file is one
 * worker and one administrator sign-in, and the administrator's sign-in budget
 * (FR-002/FR-006, 5 per identifier per 900 s) allows at most three list A spec
 * files that sign it in (harness.check.ts). These journeys administer people of
 * the same school as the learner journeys, so they share that sign-in. Real UI actions through the BFF; the
 * screen's own answer is asserted. Synthetic data only: every address and
 * learner number is unique to the run and carries an E2E marker.
 *
 * Holder (backend/src/auth/role-grants/first-school-role.catalogue.ts): the
 * school administrator holds BP-INVITATION-ISSUE-001, BP-INVITATION-REVOKE-001,
 * BP-LEARNER-ONBOARD-001 and BP-ENROLMENT-BATCH-001. The principal is the
 * seeded administrator (`admin`, auth-principals.ts), whose recorded TOTP
 * factor answers the ROLE_GRANT step-up that FR-025 puts on issue and revoke
 * (elevation-purpose-routes.ts IdentityInvitationsController).
 *
 * Screens and their calls, re-checked against backend/openapi.json on this tree:
 *   /identity/invitations  GET /identity/contexts (school picker), POST
 *                          /identity/invitations {intent_id, organization_id,
 *                          contact_email, capability_ceiling_ref} -> {id, state,
 *                          expires_at, version, setup_link, link_shown} (the one-time
 *                          link is shown once, INV-SEC-218; email is off, owner ruling
 *                          O10); POST /identity/invitations/:id/revoke and /reissue
 *                          {intent_id, expected_version} (INV-SEC-221). The access picker offers
 *                          the closed delegation `ceiling:<role>` (teacher, finance
 *                          preparer, finance approver); the backend re-checks the
 *                          inviter's live ceiling. The page revokes only the
 *                          invitation it just issued (no invitation list on it), so
 *                          the revoke journey issues its own invitation first.
 *   /students/onboard      GET /academic/cohorts (published classes), POST
 *                          /schools/:organizationId/learner-onboarding
 *                          (mode validate, then commit with intent_id).
 *
 * Seeded value (environment or deploy/selfhost/e2e-fixtures.local.env):
 *   E2E_ONBOARD_COHORT  name of a published class offered on /students/onboard,
 *                       current today, at a school with a published enrolment
 *                       policy that admits existing learners. The P7 seed
 *                       (seed/e2e-principals-p7.sql kind 45) writes both and
 *                       exports the class name; without them it is NOT VERIFIED.
 *
 * NOT_PROVEN: BP-ENROLMENT-BATCH-001. The backend route exists
 * (@SchoolCapability('BP-ENROLMENT-BATCH-001') on POST /enrolment-batches,
 * backend/src/enrollments/enrolment-batch/enrolment-batch.controller.ts) but the
 * portal has no client or screen that calls it, so no browser journey can drive it.
 * The only enrolment batch screen, /students/roster-batch, is
 * BP-LEARNER-ONBOARD-BATCH-001 and is proven by list-a-learners.spec.ts. Profile row 55
 * (FIRST_SCHOOL_PORTAL_V1.md:141) requires a batch distinct from row 51 so it can be
 * denied on its own; a journey through the row 51 screen would not prove it.
 */
const RUN = Date.now().toString(36);
const COHORT = listAFixture('E2E_ONBOARD_COHORT');
const ROLE_GRANT_PURPOSE = "Change a person's role or access";


async function openPeopleScreen(page: Page, path: string, heading: RegExp): Promise<void> {
  await skipToursLikeAUser(page);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, path, heading);
}

/** The feature-19 style failure notice names the failure class in its alert title. */
const refusalTitle = (page: Page, title: string) => page.getByRole('alert').filter({ hasText: title }).first();

/**
 * The server asks for the ROLE_GRANT step-up only when this session holds no live elevation for it. The worker
 * reuses one administrator session, so a later journey may run inside an elevation an earlier one granted; this
 * answers the dialog when it opens and otherwise waits for the screen's answer. The backend decides either way.
 */
async function stepUpIfAsked(page: Page, answered: Locator): Promise<void> {
  const dialog = stepUpDialog(page);
  await expect(dialog.or(answered).first()).toBeVisible({ timeout: 15_000 });
  if (await dialog.isVisible()) await completeStepUp(page, 'admin', ROLE_GRANT_PURPOSE);
}

/** Issues one teacher invitation to `email` and waits for the server's issued answer. */
async function issueInvitation(page: Page, email: string, { stepUpExpected }: { stepUpExpected: boolean }) {
  await openPeopleScreen(page, '/identity/invitations', /invite staff/i);
  const send = page.getByRole('button', { name: 'Send invitation' });
  await expect(page.getByText('You have no access you can give yet.')).toHaveCount(0);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Access to give').selectOption({ label: 'Teacher' });
  await expect(send).toBeEnabled({ timeout: 15_000 });
  await send.click();
  const issued = page.getByTestId('identity-invite-issued');
  if (stepUpExpected) await completeStepUp(page, 'admin', ROLE_GRANT_PURPOSE);
  else await stepUpIfAsked(page, issued);
  await expect(page.getByTestId('identity-live-region')).toHaveText(
    'Invitation created. Copy the link now and give it to the person. It is shown once.',
    { timeout: 15_000 }
  );
  await expect(issued).toContainText('The link stops working on');
  await readInAppLink(page, 'Invitation link');
  await expect(refusalTitle(page, 'This invitation was not sent')).toHaveCount(0);
  return issued;
}

/**
 * Declares the people journeys, each behind its own list A gate, and reports the row no screen can drive.
 * The first issue is the first ROLE_GRANT action of the administrator session this file's worker holds.
 */
export function declarePeopleJourneys(): void {
  console.warn(
    'NOT_PROVEN: BP-ENROLMENT-BATCH-001: the backend route exists (POST /enrolment-batches, enrolment-batch.controller.ts) but the portal has no client or screen that calls it, so no browser journey can drive it.'
  );

  declareListAJourney('staff invitations', ['admin'], {}, () =>
    test.describe('list A people journeys: staff invitations', () => {
      test.describe.configure({ timeout: STEP_UP_JOURNEY_TIMEOUT_MS });
      test.beforeAll(async () => {
        test.setTimeout(BUDGET_PACING_TIMEOUT_MS);
        await paceListABudget('invitations');
      });

      test('BP-INVITATION-ISSUE-001: the school administrator invites a teacher after a password + TOTP step-up; the server records the pending invitation and shows its expiry', async ({
        adminPage: page,
      }) => {
        // First ROLE_GRANT action of this session: the server must ask for the step-up.
        const issued = await issueInvitation(page, `e2e-invite-${RUN}@example.com`, { stepUpExpected: true });
        await expect(issued.getByRole('button', { name: 'Revoke invitation' })).toBeEnabled();
      });

      // FIRST_SCHOOL_PORTAL_V1 §3.A rows 10–12 admit issue/accept/revoke,
      // not the independent reissue operation. Feature-96 FR-009 describes
      // recovery by revoke + issue, not admission of this atomic replacement.
      // identity-requirement-gate.ts classifies REISSUE as NOT_LISTED_DISABLED.
      test('BP-INVITATION-REISSUE-001 expected-DISABLED in FIRST_SCHOOL_PORTAL_V1: atomic reissue refuses without exposing a replacement link', async ({
        adminPage: page,
      }) => {
        const issued = await issueInvitation(page, `e2e-reissue-${RUN}@example.com`, { stepUpExpected: false });
        const first = await readInAppLink(page, 'Invitation link');
        expect(first).toBeTruthy();
        await issued.getByRole('button', { name: 'Hide link' }).click();
        await expect(issued).toContainText('The link was already shown and cannot be shown again.');
        await expect(page.getByLabel('Invitation link')).toHaveCount(0);

        await issued.getByRole('button', { name: 'Reissue invitation' }).click();
        const confirm = page.getByRole('dialog', { name: 'Replace this invitation?' });
        await expect(confirm).toContainText('The old link will stop working');
        const replacement = page.waitForResponse((response) =>
          response.request().method() === 'POST' &&
          /^\/api\/v1\/identity\/invitations\/[^/]+\/reissue$/.test(new URL(response.url()).pathname)
        );
        await confirm.getByRole('button', { name: 'Reissue invitation' }).click();
        const response = await replacement;
        expect(response.status()).toBe(404);
        if (!response.ok()) {
          const body: unknown = await response.json();
          const error = body !== null && typeof body === 'object' && 'error' in body ? body.error : null;
          const code = error !== null && typeof error === 'object' && 'code' in error ? error.code : 'unavailable';
          // Never print the invitation link, request body, session proof or envelope identifiers.
          console.warn(`[invitation-reissue] endpoint=POST /api/v1/identity/invitations/:id/reissue status=${response.status()} code=${typeof code === 'string' ? code : 'unavailable'}`);
        }

        const body: unknown = await response.json();
        const error = body && typeof body === 'object' && 'error' in body ? body.error : null;
        expect(error).toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
        await expect(page.getByRole('status').filter({ hasText: 'Not available' })).toBeVisible({
          timeout: 15_000,
        });
        const second = page.getByLabel('Invitation link');
        await expect(second, 'a disabled replacement exposes no new token').toHaveCount(0);
        await expect(issued).toContainText('The link was already shown and cannot be shown again.');
      });

      test('BP-INVITATION-REVOKE-001: the administrator revokes a pending invitation after confirming; the server answers revoked and the revoke action is gone', async ({
        adminPage: page,
      }) => {
        const issued = await issueInvitation(page, `e2e-revoke-${RUN}@example.com`, { stepUpExpected: false });
        await issued.getByRole('button', { name: 'Revoke invitation' }).click();
        const confirm = page.getByRole('dialog', { name: 'Revoke this invitation?' });
        await expect(confirm).toContainText('The link will stop working.');
        await confirm.getByRole('button', { name: 'Revoke invitation' }).click();

        const live = page.getByTestId('identity-live-region');
        await stepUpIfAsked(page, live.filter({ hasText: 'The invitation was revoked.' }));
        await expect(live).toHaveText('The invitation was revoked. The link no longer works.', { timeout: 15_000 });
        await expect(page.getByTestId('identity-invite-issued')).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Revoke invitation' })).toHaveCount(0);
      });
    })
  );

  declareListAJourney('single learner onboarding', ['admin'], { E2E_ONBOARD_COHORT: COHORT }, () =>
    test.describe('list A people journeys: single learner onboarding', () => {
      test('BP-LEARNER-ONBOARD-001: the administrator checks one typed learner (nothing saved), saves it into a published class, and the learner reads back in the student list', async ({
        adminPage: page,
      }) => {
        const learnerNumber = `E2E-ONB-${RUN.toUpperCase()}`;
        const lastName = `Onboard${RUN}`;
        await openPeopleScreen(page, '/students/onboard', /add one learner/i);
        await page.getByLabel('Learner number').fill(learnerNumber);
        await page.getByLabel('First name').fill('E2E');
        await page.getByLabel('Last name').fill(lastName);
        await page.getByLabel('Class').selectOption({ label: COHORT });
        await page.getByLabel('Start date').fill('2027-01-11');

        const save = page.getByRole('button', { name: 'Save learner' });
        await expect(save).toBeDisabled();
        await page.getByRole('button', { name: 'Check details' }).click();
        const outcome = page.getByTestId('learner-onboard-outcome');
        await expect(outcome).toContainText('The details passed every check. Nothing has been saved yet.', {
          timeout: 30_000,
        });
        await expect(outcome).toContainText('A new learner record will be created when you save.');

        await save.click();
        await expect(outcome).toContainText('The learner record was created.', { timeout: 30_000 });
        await expect(outcome).toContainText(learnerNumber);
        await expect(outcome).toContainText('Placing this learner in a class is done through enrolment, not here.');

        // Read back: the onboarded learner is a real record of this school.
        await page.goto('/students', { waitUntil: 'domcontentloaded' });
        await expectAuthenticatedView(page, '/students', /student management/i);
        await page.getByPlaceholder('Search students by name, ID, or guardian...').fill(learnerNumber);
        await expect(page.getByText(lastName).first()).toBeVisible({ timeout: 15_000 });
      });
    })
  );
}
