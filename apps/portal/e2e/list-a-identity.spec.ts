import { test, expect, answerSignInChallenge, credentialsOf, signInMfaStep, submitPasswordSignIn } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { completeStepUp, STEP_UP_JOURNEY_TIMEOUT_MS } from './list-a-step-up';
import { expectAuthenticatedView } from './authenticated-view';
import { wrongTotp } from './totp';
import type { Page } from '@playwright/test';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A journeys of the dedicated TOTP-enrolled
 * school administrator (`stepup`): the sign-in challenge (BP-IDENTITY-MFA-001),
 * purpose-bound step-up (BP-SESSION-ELEVATE-001) and the school role grant
 * issue and revoke it guards (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001).
 *
 * Seed (deploy/selfhost/seed/e2e-principals.mjs, after seed.sh on the local
 * staging stack): the principal holds a live school_administrator grant and one
 * enrolled TOTP factor whose secret is only in the gitignored local accounts
 * file. The grantee is the synthetic staff profile "Synthetic Grantee"
 * (fixed seed id below), which holds no grant before the run. Every journey of
 * this principal is in this ONE serial file: a TOTP code is single use per step.
 */
const GRANTEE_NAME = 'Synthetic Grantee';
/** pg_temp.bp_uuid(13, 7) in deploy/selfhost/seed/e2e-principals.sql. */
const GRANTEE_ID = '5e1f000d-0000-4000-8000-000000000007';
const GRANT_PURPOSE = "Change a person's role or access";
const RUN = Date.now().toString(36);
const pad = (value: number) => String(value).padStart(2, '0');
/** `YYYY-MM-DDTHH:mm` in UTC: the grant dialog reads its datetime-local value as UTC. */
const utcInput = (at: Date) =>
  `${at.getUTCFullYear()}-${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())}T${pad(at.getUTCHours())}:${pad(at.getUTCMinutes())}`;

async function openGrants(page: Page) {
  await page.goto('/admin/role-grants', { waitUntil: 'domcontentloaded' });
  await expectAuthenticatedView(page, '/admin/role-grants', /school access/i);
}

/** The grant table filtered to the grantee and one status. */
async function granteeRows(page: Page, status: 'active' | 'revoked' | 'all') {
  await page.getByLabel('Person', { exact: true }).selectOption(GRANTEE_ID);
  await page.getByLabel('Access status').selectOption(status);
  const table = page.getByRole('table', { name: 'School access grants' });
  await expect(table).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Loading access grants…')).toHaveCount(0, { timeout: 15_000 });
  return table.getByRole('row').filter({ hasText: 'teacher' });
}

/**
 * The grantee's grants that are not revoked, current or scheduled. A grant is never backdated
 * (role-grant-issue.helper.ts), so the one this run issues starts in the future and is not yet in the Active filter.
 */
async function granteeLiveRows(page: Page) {
  return (await granteeRows(page, 'all')).filter({ hasNotText: 'REVOKED' });
}

declareListAJourney('step-up principal: MFA, elevation and role grants', ['stepup'], {}, () =>
  test.describe.serial('list A MFA, step-up and role grant journeys', () => {
    test.describe.configure({ timeout: STEP_UP_JOURNEY_TIMEOUT_MS });
    test('BP-IDENTITY-MFA-001: the enrolled administrator must answer the TOTP challenge; a wrong code is refused and a fresh one reaches the portal', async ({
      page,
    }) => {
      const { totpSecret } = credentialsOf('stepup');
      await submitPasswordSignIn(page, 'stepup');
      const step = signInMfaStep(page);
      await expect(step).toBeVisible({ timeout: 30_000 });
      expect(new URL(page.url()).pathname).toMatch(/^\/auth/);

      await step.getByLabel('6-digit code from your authenticator app').fill(wrongTotp(totpSecret ?? ''));
      await step.getByRole('button', { name: 'Verify code' }).click();
      await expect(step.getByText('That code was not accepted. Wait for a new code and try again.')).toBeVisible({
        timeout: 15_000,
      });
      expect(new URL(page.url()).pathname).toMatch(/^\/auth/);

      await answerSignInChallenge(page, 'stepup');
      await page.waitForURL((url) => !url.pathname.startsWith('/auth'), { timeout: 30_000 });
      await openGrants(page);
    });

    test('BP-GRANT-ISSUE-001 and BP-SESSION-ELEVATE-001: the grant is sent only after a password + TOTP step-up (a wrong code is refused) and reads back in the grant list', async ({
      stepupPage: page,
    }) => {
      await openGrants(page);
      await expect(await granteeLiveRows(page), 'the grantee must hold no current or scheduled grant before the run').toHaveCount(0);

      await page.getByLabel('Search staff').fill(GRANTEE_NAME);
      await page.getByRole('button', { name: 'Grant access' }).click();
      const dialog = page.getByRole('dialog', { name: 'Grant school access' });
      await dialog.getByLabel('Staff member').selectOption({ label: GRANTEE_NAME });
      await dialog.getByLabel('Role').selectOption('teacher');
      // Never backdated (role-grant-issue.helper.ts:151-154): start two minutes ahead.
      await dialog.getByLabel('Effective start (UTC)').fill(utcInput(new Date(Date.now() + 2 * 60_000)));
      await dialog.getByRole('button', { name: 'Confirm grant' }).click();

      await completeStepUp(page, 'stepup', GRANT_PURPOSE, { refuseFirst: true });
      await expect(page.getByRole('alert').filter({ hasText: 'Access granted.' })).toBeVisible({
        timeout: 15_000,
      });

      const rows = await granteeLiveRows(page);
      await expect(rows).toHaveCount(1, { timeout: 15_000 });
    });

    test('BP-GRANT-REVOKE-001: the administrator revokes the grant with a reason; it reads back revoked and leaves the active list', async ({
      stepupPage: page,
    }) => {
      await openGrants(page);
      // The grant store is append-only: revoked rows from earlier runs on the same stack stay, so count relatively.
      const revokedBefore = await (await granteeRows(page, 'revoked')).count();
      const active = await granteeLiveRows(page);
      await expect(active).toHaveCount(1, { timeout: 15_000 });
      await active.first().getByRole('button', { name: 'Revoke access' }).click();
      const dialog = page.getByRole('dialog', { name: 'Remove this access?' });
      await dialog.getByLabel('Reason (optional)').fill(`E2E revoke ${RUN}`);
      await dialog.getByRole('button', { name: 'Confirm revocation' }).click();
      // A new session holds no elevation, so the server asks for the same purpose again.
      await completeStepUp(page, 'stepup', GRANT_PURPOSE);
      await expect(
        page.getByRole('alert').filter({ hasText: 'Access removed. Other grants and the staff account are unchanged.' })
      ).toBeVisible({ timeout: 15_000 });

      await expect(await granteeLiveRows(page)).toHaveCount(0, { timeout: 15_000 });
      const revoked = await granteeRows(page, 'revoked');
      await expect(revoked).toHaveCount(revokedBefore + 1, { timeout: 15_000 });
      await expect(revoked.first()).toContainText('REVOKED');
    });
  })
);
