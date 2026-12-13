import { randomUUID } from 'node:crypto';
import { expect, type Browser } from '@playwright/test';
import { submitSignInForm, SESSION_COOKIE } from './list-a-recovery-helpers';
import { bffGetJson, bffPostJson, sessionOf } from './list-p3-bff';
import { journeyRecord, journeyUuid } from './enrolment-journey-evidence';

/**
 * Invitation setup creates a real provider identity and a tenant-less profile, NOT a school binding
 * (invitation-setup.helper.ts:215-234). Before acceptance, prove this verified identity cannot gain
 * a binding or read school records. The existing invitation journey subsequently accepts the SAME subject.
 * No provider/SQL access, new environment name, seed mutation or extra seeded-principal sign-in.
 */
export async function expectUnboundPrincipalRefused(
  browser: Browser,
  baseURL: string | undefined,
  invitee: { email: string; password: string },
  invitationToken: string,
): Promise<string> {
  const context = await browser.newContext({ baseURL });
  try {
    const page = await context.newPage();
    await page.goto('/auth', { waitUntil: 'domcontentloaded' });
    const setupStatus = await page.evaluate(async (input) => {
      const response = await fetch('/api/v1/auth/web-session/setup/complete', {
        method: 'POST', credentials: 'same-origin', redirect: 'error',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(input),
      });
      return response.status;
    }, {
      token: invitationToken, contact_email: invitee.email,
      new_password: invitee.password, intent_id: randomUUID(),
    });
    expect(setupStatus, 'setup must create the verified subject without accepting the invitation').toBe(200);
    expect((await context.cookies()).some((cookie) => cookie.name === SESSION_COOKIE)).toBe(false);
    const accepted = page.waitForResponse((response) => response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/v1/auth/web-session/login');
    await submitSignInForm(page, invitee.email, invitee.password);
    expect((await accepted).status(), 'the provider identity really authenticates; it is not an unknown address').toBe(200);
    // The sign-in page may navigate after the accepted answer; poll only the safe status projection.
    await expect.poll(async () => {
      try {
        const status = await bffGetJson(page, '/auth/web-session/status');
        const principal = journeyRecord(journeyRecord(status.json).principal);
        return status.status === 200 && typeof principal.userId === 'string' && principal.tenantId === null;
      } catch {
        return false;
      }
    }, { timeout: 15_000 }).toBe(true);
    const session = await sessionOf(page);
    journeyUuid(session.userId);
    const refusedRead = await bffGetJson(page, '/students?page=1&limit=1');
    expect(refusedRead.status, 'an authenticated but unbound identity has no school record authority').toBe(403);
    const refusedBind = await bffPostJson(page, '/identity/principal-bindings', session.csrf, {
      intent_id: randomUUID(), ceremony_ref: 'e2e-unbound-without-linking-proof',
    });
    expect(refusedBind.status).toBe(404);
    expect(journeyRecord(refusedBind.json).error).toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
    expect((await sessionOf(page)).userId).toBe(session.userId);
    return session.userId;
  } finally {
    await context.close();
  }
}
