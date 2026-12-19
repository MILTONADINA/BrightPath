import { randomUUID } from 'node:crypto';
import { expect, type Browser } from '@playwright/test';
import { submitSignInForm } from './list-a-recovery-helpers';
import { bffGetJson, bffPostJson, sessionOf } from './list-p3-bff';
import { journeyRecord, journeyUuid } from './enrolment-journey-evidence';

/**
 * Principal boundaries of the invitee session (restored from 3cb2ce2e9d and re-targeted, INV-AUTHZ-170).
 *
 * Until db2a285057 setup left a tenant-less, grant-less subject, and this helper proved that unbound identity
 * could neither bind a principal nor read school records before it accepted. setup/complete now creates the
 * subject, consumes the invitation and grants in one transaction, so the e2e stack cannot reach a tenant-less
 * NON-platform account any more: the only remaining producers are a setup whose in-transaction acceptance is
 * refused after creation (inviter narrowed, tenant closed) and an account that existed before the invitation,
 * neither of which this journey can create without seed or SQL access. So, on the session the invitee really
 * has after setup and one fresh sign-in:
 *  - the server bound the tenant;
 *  - principal binding is still refused for this verified identity (RELEASE.OPERATION.DISABLED, as before);
 *  - neither refusal substitutes another principal (same subject before and after);
 * and the caller proves the same-account grant on the administrator's grant list. The tenant-less 403 on a
 * school record read is proven in backend jest (roles.guard.spec.ts, tenant-less profile refused with 403).
 */
export async function expectSetupInviteeBoundaries(
  browser: Browser,
  baseURL: string | undefined,
  invitee: { email: string; password: string },
): Promise<string> {
  const context = await browser.newContext({ baseURL });
  try {
    const page = await context.newPage();
    const login = page.waitForResponse((response) => response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/v1/auth/web-session/login');
    await submitSignInForm(page, invitee.email, invitee.password);
    expect((await login).status(), 'the same invitee authenticates in an independent session').toBe(200);
    await expect.poll(async () => {
      try { return (await sessionOf(page)).userId; } catch { return ''; }
    }, { timeout: 15_000 }).toMatch(/^[0-9a-f-]{36}$/);
    const status = await bffGetJson(page, '/auth/web-session/status');
    expect(status.status).toBe(200);
    const principal = journeyRecord(journeyRecord(status.json).principal);
    expect(typeof principal.tenantId, 'setup/complete bound the new subject to the invitation tenant').toBe('string');
    const session = await sessionOf(page);
    journeyUuid(session.userId);
    const refusedBind = await bffPostJson(page, '/identity/principal-bindings', session.csrf, {
      intent_id: randomUUID(), ceremony_ref: 'e2e-invitee-without-linking-proof',
    });
    expect(refusedBind.status, 'principal binding stays refused for the invited identity').toBe(404);
    expect(journeyRecord(refusedBind.json).error).toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
    expect((await sessionOf(page)).userId, 'a refusal never substitutes another principal').toBe(session.userId);
    return session.userId;
  } finally {
    await context.close();
  }
}
