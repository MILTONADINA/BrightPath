import { randomBytes } from 'node:crypto';
import { test, expect, signInMfaStep } from './auth.fixture';
import { declareListAJourney } from './list-a-gate';
import { completeStepUp, STEP_UP_JOURNEY_TIMEOUT_MS } from './list-a-step-up';
import { skipToursLikeAUser } from './list-a-tour';
import { recoveryLinkOf, sinkMessageIds, waitForNewMail } from './list-a-mail-sink';
import { capturedInvitationToken } from './list-p3-bff';
import {
  expectBffSessionContract,
  readSessionRoles,
  submitSignInForm,
  watchProviderCalls,
} from './list-a-recovery-helpers';
import type { Page } from '@playwright/test';

/**
 * FIRST_SCHOOL_PORTAL_V1 list A browser journeys for the two ceremonies the BFF
 * mails a link for (roadmap P1 #2; TOTP step-up itself is proven by
 * list-a-identity.spec.ts):
 *
 *  - BP-INVITATION-ISSUE-001 + BP-INVITATION-ACCEPT-001 (feature 21 FR-019,
 *    FR-025, FR-026; feature 96 US-96.3): the school administrator invites a
 *    teacher in the portal (password + TOTP step-up), the invitee opens the
 *    ACCOUNT_SETUP link built from the local invitation capture, sets a
 *    password, is accepted and lands signed in with the invited role.
 *  - BP-IDENTITY-RECOVERY-001 (feature 05 FR-003, FR-011): the same invitee
 *    requests a reset from the sign-in page, opens the mailed link, sets a new
 *    password, signs in with it, and cannot reuse the spent link or the old
 *    password.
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
 * Seed and environment (nothing here reads or prints a credential, a token or a
 * mailbox): the local staging stack seeded by seed.sh + seed/e2e-principals.mjs
 * (SYNTH_STEPUP_EMAIL / _PASSWORD / _TOTP_SECRET in the gitignored
 * deploy/selfhost/seed-credentials.local.env), E2E_LIST_A_JOURNEYS=true, APP_URL
 * the https staging origin (the `__Host-` cookie is Secure), the Mailpit API on
 * loopback (BP_MAILPIT_URL, default http://127.0.0.1:8025) and the staging TLS
 * pin (staging-tls.ts). The invitee address is unique per run.
 *
 * Where each link is read: the local staging stack runs with
 * INVITATION_CAPTURE_ENABLED, so the backend writes an invitation's single-use
 * token to its capture file instead of mailing it
 * (backend/src/identity/invitation-capture-delivery.adapter.ts). The invitation
 * link is therefore built from that capture exactly as list-p3-guardian.spec.ts
 * and seed/e2e-principals.mjs read it (list-p3-bff.ts capturedInvitationToken:
 * recipient hash + the issued invitation id), in the delivered link form
 * `/accept#t=<token>&purpose=setup`. The capture adapter carries invitations
 * only; a recovery link is still delivered by the backend's one email
 * operation, so the recovery journey reads it from the mail sink.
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

    test('BP-INVITATION-ISSUE-001 and BP-INVITATION-ACCEPT-001: an invited teacher opens the delivered setup link, sets a password, is accepted and lands signed in with the teacher role', async ({
      stepupPage: admin,
      browser,
      baseURL,
    }) => {
      await skipToursLikeAUser(admin);

      // 1. The administrator issues the invitation after the purpose-bound step-up; its id names the capture row.
      await admin.goto('/identity/invitations', { waitUntil: 'domcontentloaded' });
      await expect(admin.getByRole('heading', { name: /invite staff/i }).first()).toBeVisible({ timeout: 15_000 });
      await admin.getByLabel('Email address').fill(invitee.email);
      await admin.getByLabel('Access to give').selectOption({ label: 'Teacher' });
      const send = admin.getByRole('button', { name: 'Send invitation' });
      await expect(send).toBeEnabled({ timeout: 15_000 });
      const issued = admin.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          new URL(response.url()).pathname === '/api/v1/identity/invitations' &&
          response.status() === 201,
        { timeout: STEP_UP_JOURNEY_TIMEOUT_MS },
      );
      await send.click();
      await completeStepUp(admin, 'stepup', ROLE_GRANT_PURPOSE);
      await expect(admin.getByTestId('identity-live-region')).toHaveText(
        'Invitation recorded. If the address can receive email, the person will get a link.',
        { timeout: 15_000 },
      );

      const invitation = (await (await issued).json().catch(() => null)) as { id?: unknown; data?: { id?: unknown } } | null;
      const invitationId = invitation?.data?.id ?? invitation?.id;
      expect(typeof invitationId, 'the issue answer names the invitation').toBe('string');

      // 2. The one link is the captured setup token in the delivered link form; the invitee opens it in a browser
      //    of their own. The token stays in this test's memory only.
      const link = `/accept#t=${await capturedInvitationToken(invitee.email, String(invitationId))}&purpose=setup`;
      // A boolean only: the link is a bearer secret and must never reach a failure message.
      expect(/^\/accept#t=[0-9a-f]{64}&purpose=setup$/.test(link), 'the delivered ACCOUNT_SETUP link form').toBe(true);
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

        await page.locator('#accept-email').fill(invitee.email);
        await page.locator('#accept-password').fill(invitee.password);
        await page.locator('#accept-password-confirm').fill(invitee.password);
        await page.getByRole('button', { name: 'Set password & accept invitation' }).click();

        // 3. Accepted: the invitee leaves the accept flow signed in (a tenant MFA challenge is not scripted here).
        const mfa = signInMfaStep(page);
        await expect
          .poll(async () => (leftAcceptFlow(page) ? 'landed' : (await mfa.isVisible()) ? 'mfa' : 'waiting'), { timeout: 60_000 })
          .not.toBe('waiting');
        invitee.created = true;
        if (await mfa.isVisible()) {
          test.info().annotations.push({
            type: 'NOT_PROVEN',
            description: 'the tenant MFA policy challenged the freshly invited teacher; enrolment from the browser is not scripted',
          });
          return;
        }
        await expect(page.getByRole('alert').filter({ hasText: /could not|refused|invalid/i })).toHaveCount(0);

        // 4. The BFF cookie contract: opaque HttpOnly cookie, no provider token, no provider call.
        await expectBffSessionContract(page, [invitee.password]);
        expect(providerCalls, 'the portal must never call the provider').toEqual([]);
        expect(ceremonyCalls).toEqual(
          expect.arrayContaining([
            '/api/v1/auth/web-session/setup/complete',
            '/api/v1/auth/web-session/login',
            '/api/v1/identity/invitations/accept',
          ]),
        );

        // 5. The invited role is live on the session the cookie carries.
        const read = await readSessionRoles(page);
        if (read.status === 403 && read.code === 'MFA_REQUIRED') {
          test.info().annotations.push({
            type: 'NOT_PROVEN',
            description: 'the roles read asked a freshly invited teacher for MFA enrolment; the granted role is not read back',
          });
          return;
        }
        expect(read.status).toBe(200);
        expect(read.roles).toContain('teacher');
      } finally {
        await context.close();
      }
    });

    test('NOT_PROVEN: OQ-96-MASK the masked invitation address on the accept screen is undecided', async () => {
      test.fixme(true, 'OQ-96-MASK is an open owner question; the full-address absence is asserted in the acceptance journey above.');
    });

    test('BP-IDENTITY-RECOVERY-001: the invitee requests a reset from the sign-in page, sets a new password from the mailed link and signs in with it; the spent link and the old password are refused', async ({
      browser,
      baseURL,
    }) => {
      test.skip(!invitee.created, 'needs the invitee the invitation journey created');
      const newPassword = strongPassword('Recovered');
      const known = await sinkMessageIds(invitee.email);
      const context = await browser.newContext({ baseURL });
      try {
        const page = await context.newPage();
        const providerCalls = watchProviderCalls(page);
        const starts: Array<Record<string, unknown>> = [];
        page.on('request', (request) => {
          if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/v1/auth/web-session/recovery/start') {
            starts.push(request.postDataJSON() as Record<string, unknown>);
          }
        });

        // 1. The request: identity-opaque confirmation, only the mailbox is sent, only through the BFF.
        await page.goto('/auth', { waitUntil: 'domcontentloaded' });
        await page.getByRole('button', { name: /forgot password/i }).click();
        await page.locator('#reset-email').fill(invitee.email);
        await page.getByRole('button', { name: /send reset link/i }).click();
        await expect(page.getByText(/if an account exists|if this address can sign in/i).first()).toBeVisible({ timeout: 15_000 });
        expect(starts.map((body) => Object.keys(body).join())).toEqual(['email']);

        // 2. The single-use link is read from the local mail sink and opened; the token leaves the address bar.
        const mail = await waitForNewMail(invitee.email, known);
        expect(mail.subject).toMatch(/password/i);
        const link = recoveryLinkOf(mail);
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
