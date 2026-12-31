import { randomBytes } from 'node:crypto';
import { test, expect, signInMfaStep } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { completeStepUp, STEP_UP_JOURNEY_TIMEOUT_MS } from './list-a-step-up';
import { skipToursLikeAUser } from './list-a-tour';
import { answerStepUpIfAsked, readInAppLink } from './list-a-in-app-link';
import { expectSetupInviteeBoundaries } from './list-a-unbound-principal';
import {
  expectBffSessionContract,
  SESSION_COOKIE,
  readSessionRoles,
  submitSignInForm,
  watchProviderCalls,
} from './list-a-recovery-helpers';
import type { Page } from '@playwright/test';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A browser journeys for the two ceremonies that
 * hand a one-time link to a person (roadmap P1 #2; TOTP step-up itself is proven
 * by list-a-identity.spec.ts). Owner ruling O10: email is off, so staff deliver
 * both links in person and the journeys take each link from the screen that
 * shows it to the staff member (list-a-in-app-link.ts), not from a mail sink or
 * the backend's capture file:
 *
 *  - BP-INVITATION-ISSUE-001 + BP-INVITATION-ACCEPT-001 (feature 21 FR-019,
 *    FR-025, FR-026; feature 96 US-96.3; INV-SEC-218): the school administrator
 *    invites a teacher in the portal (password + TOTP step-up), the invitee
 *    opens the setup link the administrator was shown, sets a password (setup
 *    itself consumes the invitation and grants: INV-AUTHZ-170), signs in fresh
 *    checks acceptance and lands with the invited role after ALREADY_ACCEPTED.
 *  - BP-IDENTITY-RECOVERY-001 (feature 05 FR-003, FR-011) through
 *    BP-IDENTITY-RECOVERY-ASSIST-001 (INV-SEC-220): the administrator creates a
 *    reset link for the same invitee on the users view, the invitee opens it,
 *    sets a new password, signs in with it, and cannot reuse the spent link or
 *    the old password.
 *
 * Recovery runs on the invitee this file creates, so no seeded password is
 * rotated and the stack needs no re-seed afterwards (bff-recovery.test.mjs
 * rotates the seeded teacher's). Both journeys are ONE serial describe: the
 * recovery needs the account the invitation journey created.
 *
 * The principal is the TOTP-enrolled `stepup` administrator (a school
 * administrator by live grant, list-a-identity.spec.ts), not the shared
 * administrator, whose list A sign-in budget is spent (harness.check.ts).
 *
 * Both links need the signed staging profile to admit their operations
 * (identity.invitation.issue and identity.recovery_link.issue); a profile that
 * does not admit the reset-link operation answers the uniform disabled response
 * and this file's recovery journey fails there, which is the correct outcome
 * until the owner signs such a profile.
 *
 * Seed and environment (nothing here reads or prints a credential, a token or a
 * mailbox): the local staging stack seeded by seed.sh + seed/e2e-principals.mjs
 * (SYNTH_STEPUP_EMAIL / _PASSWORD / _TOTP_SECRET in the gitignored
 * deploy/selfhost/seed-credentials.local.env), E2E_LIST_A_JOURNEYS=true, APP_URL
 * the https staging origin (the `__Host-` cookie is Secure) and the staging TLS
 * pin (staging-tls.ts). The invitee address is unique per run.
 *
 * NOT_PROVEN: OQ-96-MASK. The identity accept page shows no masked address
 * (feature 96 FR-009 names one, the owner has not decided where it is shown for
 * the BFF setup link), so deny-by-default is asserted: the full address is not on
 * the page before the invitee types it. The masked form itself is not asserted.
 */
const RUN = `${Date.now().toString(36)}${randomBytes(3).toString('hex')}`;
const ROLE_GRANT_PURPOSE = "Change a person's role or access";
const strongPassword = (label: string) => `${label}-${randomBytes(9).toString('base64url')}!9a`;

interface Invitee {
  email: string;
  password: string;
  created: boolean;
}

const leftAcceptFlow = (page: Page) => !/^\/(accept|identity\/accept|auth)(\/|$)/.test(new URL(page.url()).pathname);

declareListAJourney('invitation acceptance and password recovery through the BFF', ['stepup'], {}, () =>
  test.describe.serial('list A invitation acceptance and recovery journeys', () => {
    test.describe.configure({ timeout: STEP_UP_JOURNEY_TIMEOUT_MS });
    const invitee: Invitee = { email: `e2e-invitee-${RUN}@example.org`, password: strongPassword('Invited'), created: false };

    test('BP-PRINCIPAL-BIND-001 BP-INVITATION-ISSUE-001 BP-INVITATION-ACCEPT-001: a setup-only provider identity is refused school access and unapproved binding, then invitation acceptance binds that same subject to one teacher grant read back by the administrator', async ({
      stepupPage: admin,
      browser,
      baseURL,
    }) => {
      test.setTimeout(180_000);
      await skipToursLikeAUser(admin);

      // 1. The administrator issues the invitation after the purpose-bound step-up.
      await admin.goto('/identity/invitations', { waitUntil: 'domcontentloaded' });
      await expect(admin.getByRole('heading', { name: /invite staff/i }).first()).toBeVisible({ timeout: 15_000 });
      await admin.getByLabel('Email address').fill(invitee.email);
      await admin.getByLabel('Access to give').selectOption({ label: 'Teacher' });
      const send = admin.getByRole('button', { name: 'Send invitation' });
      await expect(send).toBeEnabled({ timeout: 15_000 });
      await send.click();
      await completeStepUp(admin, 'stepup', ROLE_GRANT_PURPOSE);
      await expect(admin.getByTestId('identity-live-region')).toHaveText(
        'Invitation created. Copy the link now and give it to the person. It is shown once.',
        { timeout: 15_000 },
      );

      // 2. The one link is the one the issuing screen shows the administrator (nothing is mailed); the invitee
      //    opens it in a browser of their own. The path is the backend's INVITATION_SETUP_PATH with the token in
      //    the fragment.
      const link = await readInAppLink(admin, 'Invitation link');
      expect(link).toMatch(/^\/accept#t=[0-9a-f]{64}&purpose=setup$/);
      // INV-AUTHZ-170: setup/complete itself creates the subject, consumes the invitation and writes the grant,
      // so the page checks the server's already-accepted outcome after signing in.
      const invitationToken = /#t=([0-9a-f]{64})&/.exec(link)?.[1] ?? '';
      expect(invitationToken, 'the shown link carries the 64-hex setup token').toMatch(/^[0-9a-f]{64}$/);
      const context = await browser.newContext({ baseURL });
      try {
        const page = await context.newPage();
        const providerCalls = watchProviderCalls(page);
        const ceremonyCalls: string[] = [];
        page.on('request', (request) => {
          const { pathname } = new URL(request.url());
          if (request.method() === 'POST' && pathname.startsWith('/api/v1/')) ceremonyCalls.push(pathname);
        });

        await page.goto(link, { waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('heading', { name: 'Set your password and join' })).toBeVisible({ timeout: 15_000 });
        // NOT_PROVEN OQ-96-MASK: deny by default, the full address is not shown before the invitee types it.
        expect(await page.locator('body').innerText()).not.toContain(invitee.email);
        test.info().annotations.push({
          type: 'NOT_PROVEN',
          description: 'OQ-96-MASK: where the masked invitation address is shown on the BFF setup link is undecided',
        });
        console.log('[observe] NOT_PROVEN OQ-96-MASK: where the masked invitation address is shown on the BFF setup link is undecided');

        await page.locator('#accept-email').fill(invitee.email);
        await page.locator('#accept-password').fill(invitee.password);
        await page.locator('#accept-password-confirm').fill(invitee.password);
        const setupComplete = page.waitForResponse((response) => response.request().method() === 'POST' &&
          new URL(response.url()).pathname === '/api/v1/auth/web-session/setup/complete');
        const acceptComplete = page.waitForResponse((response) => response.request().method() === 'POST' &&
          new URL(response.url()).pathname === '/api/v1/identity/invitations/accept');
        await page.getByRole('button', { name: 'Set password & accept invitation' }).click();
        const setupResponse = await setupComplete;
        expect(setupResponse.status()).toBe(200);
        expect((await setupResponse.allHeaders())['set-cookie'] ?? '', 'setup/complete sets no session cookie').not.toContain(SESSION_COOKIE);
        const acceptResponse = await acceptComplete;
        expect(acceptResponse.status()).toBe(409);
        expect(await acceptResponse.json()).toMatchObject({ error: { code: 'IDENTITY.INVITATION.ALREADY_ACCEPTED' } });

        // 3. Joined by setup: the invitee leaves the accept flow signed in (a tenant MFA challenge is not scripted here).
        const mfa = signInMfaStep(page);
        await expect
          .poll(async () => (leftAcceptFlow(page) ? 'landed' : (await mfa.isVisible()) ? 'mfa' : 'waiting'), { timeout: 60_000 })
          .not.toBe('waiting');
        invitee.created = true;
        await expect(mfa, 'a binding journey cannot pass without completing the invitee ceremony').toBeHidden();
        await expect(page.getByRole('alert').filter({ hasText: /could not|refused|invalid/i })).toHaveCount(0);

        // 4. The BFF cookie contract: opaque HttpOnly cookie, no provider token, no provider call.
        await expectBffSessionContract(page, [invitee.password]);
        expect(providerCalls, 'the portal must never call the provider').toEqual([]);
        expect(ceremonyCalls).toEqual(
          expect.arrayContaining(['/api/v1/auth/web-session/setup/complete', '/api/v1/auth/web-session/login']),
        );
        expect(ceremonyCalls, 'every setup invitee checks acceptance after sign-in').toContain(
          '/api/v1/identity/invitations/accept',
        );

        // 4b. The invitee session's principal boundaries: tenant bound by setup, principal binding still refused,
        //     no principal substituted (list-a-unbound-principal.ts, re-targeted for INV-AUTHZ-170).
        const boundSubjectId = await expectSetupInviteeBoundaries(browser, baseURL, invitee);

        // 5. The invited grant is live on the session the cookie carries.
        const read = await readSessionRoles(page);
        expect(read.status).toBe(200);
        // Feature 21 FR-019 (OWNER-GRANT-001 Option A): the outcome is one scoped school grant on this session.
        expect(read.grantSchools, 'the accepted invitation is one current school grant').toHaveLength(1);
        const inviteeId = await page.evaluate(async () => {
          const body: unknown = await (await fetch('/api/v1/auth/web-session/status', { credentials: 'same-origin' })).json();
          const root = (body ?? {}) as { data?: { principal?: { userId?: unknown } }; principal?: { userId?: unknown } };
          const id = root.data?.principal?.userId ?? root.principal?.userId;
          return typeof id === 'string' ? id : '';
        });
        expect(inviteeId).toMatch(/^[0-9a-f-]{36}$/);
        expect(inviteeId, 'setup binds and grants the same verified subject; it must not substitute another principal').toBe(boundSubjectId);
        test.info().annotations.push({ type: 'invitee landing', description: new URL(page.url()).pathname });

        // 6. Read back on the administrator's grant list (the screen BP-GRANT-ISSUE-001 reads back on): the invitee's
        //    principal holds exactly one active teacher grant.
        await admin.goto('/admin/role-grants', { waitUntil: 'domcontentloaded' });
        await admin.getByLabel('Person', { exact: true }).selectOption(inviteeId);
        await admin.getByLabel('Access status').selectOption('active');
        const table = admin.getByRole('table', { name: 'School access grants' });
        await expect(table).toBeVisible({ timeout: 15_000 });
        await expect(admin.getByText('Loading access grants…')).toHaveCount(0, { timeout: 15_000 });
        await expect(table.getByRole('row').filter({ hasText: 'teacher' })).toHaveCount(1, { timeout: 15_000 });

        // 7. Observation only (not asserted): what the invitee sees on the teacher home, printed to the run log.
        await page.goto('/teacher/home', { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => undefined);
        const heading = (await page.getByRole('heading').first().textContent({ timeout: 10_000 }).catch(() => null)) ?? '';
        console.log(
          `[observe] invitee roles=${JSON.stringify(read.roles)} teacher-home path=${new URL(page.url()).pathname} heading=${JSON.stringify(heading.trim().slice(0, 80))}`,
        );
      } finally {
        await context.close();
      }
    });

    test('NOT_PROVEN: OQ-96-MASK the masked invitation address on the accept screen is undecided', async () => {
      test.fixme(true, 'OQ-96-MASK is an open owner question; the full-address absence is asserted in the acceptance journey above.');
    });

    test('BP-IDENTITY-RECOVERY-001 and BP-IDENTITY-RECOVERY-ASSIST-001: the administrator creates a reset link for the invitee on the users view, the invitee sets a new password from it and signs in with it; the spent link and the old password are refused', async ({
      stepupPage: admin,
      browser,
      baseURL,
    }) => {
      // skip-ledger: auth-S1
      test.skip(!invitee.created, 'needs the invitee the invitation journey created');
      const newPassword = strongPassword('Recovered');
      await skipToursLikeAUser(admin);
      const context = await browser.newContext({ baseURL });
      try {
        const page = await context.newPage();
        const providerCalls = watchProviderCalls(page);
        // 1. The administrator finds the invitee on the users view and creates a reset link for them after the
        //    purpose-bound step-up; the link is shown once to the administrator and nothing is mailed.
        await admin.goto('/admin/users-roles', { waitUntil: 'domcontentloaded' });
        await expect(admin.getByRole('heading', { name: /users & roles/i }).first()).toBeVisible({ timeout: 15_000 });
        await admin.getByLabel('Search users').fill(invitee.email);
        const row = admin.getByRole('row').filter({ hasText: invitee.email });
        await expect(row).toHaveCount(1, { timeout: 15_000 });
        await row.getByRole('button', { name: 'Create reset link' }).click();
        const dialog = admin.getByRole('dialog', { name: /reset link/i });
        await dialog.getByRole('button', { name: 'Create link' }).click();
        await answerStepUpIfAsked(admin, 'stepup', ROLE_GRANT_PURPOSE, dialog.getByLabel('Reset link'));
        const link = await readInAppLink(admin, 'Reset link');
        expect(link).toMatch(/^\/auth\/recovery#token=[A-Za-z0-9_-]{43}$/);
        await dialog.getByRole('button', { name: 'Close' }).click();

        // 2. The invitee opens the link in their own browser; the token leaves the address bar.
        await page.goto(link, { waitUntil: 'domcontentloaded' });
        await expect.poll(() => new URL(page.url()).hash.includes('token=')).toBe(false);
        await page.locator('#new-password').fill(newPassword);
        await page.locator('#confirm-password').fill(newPassword);
        const completed = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/v1/auth/web-session/recovery/complete');
        await page.getByRole('button', { name: 'Reset Password' }).click();
        expect((await completed).status()).toBe(200);
        await expect(page).toHaveURL(/\/auth(\?|$)/, { timeout: 15_000 });

        // 3. The new password signs in; the session is the opaque cookie.
        await submitSignInForm(page, invitee.email, newPassword);
        const mfa = signInMfaStep(page);
        await expect
          .poll(async () => (leftAcceptFlow(page) ? 'landed' : (await mfa.isVisible()) ? 'mfa' : 'waiting'), { timeout: 45_000 })
          .not.toBe('waiting');
        if (await mfa.isVisible()) {
          test.info().annotations.push({
            type: 'NOT_PROVEN',
            description: 'the tenant MFA policy challenged the recovered teacher; the post-recovery landing is not asserted',
          });
          console.log('[observe] NOT_PROVEN the tenant MFA policy challenged the recovered teacher; the post-recovery landing is not asserted');
        } else {
          await expectBffSessionContract(page, [newPassword, invitee.password]);
        }

        // 4. The link is single-use: opening it again and submitting is refused generically.
        await page.context().clearCookies();
        await page.goto(link, { waitUntil: 'domcontentloaded' });
        await page.locator('#new-password').fill(newPassword);
        await page.locator('#confirm-password').fill(newPassword);
        const replay = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/v1/auth/web-session/recovery/complete');
        await page.getByRole('button', { name: 'Reset Password' }).click();
        expect((await replay).status()).toBe(400);
        await expect(page).toHaveURL(/\/auth\/recovery/);

        // 5. The previous password no longer signs in.
        await submitSignInForm(page, invitee.email, invitee.password);
        await expect(page.getByRole('alert').or(page.locator('[data-sonner-toast], li[role="status"]')).first()).toBeVisible({ timeout: 15_000 });
        expect(new URL(page.url()).pathname).toMatch(/^\/auth/);
        expect(providerCalls, 'the portal must never call the provider').toEqual([]);
      } finally {
        await context.close();
      }
    });
  }),
);
