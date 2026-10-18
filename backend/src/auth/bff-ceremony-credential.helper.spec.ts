import { ForbiddenException } from '@nestjs/common';
import {
  GOOD_PASSWORD,
  OLD_PASSWORD,
  PORTAL_ORIGIN,
  TENANT_ID,
  USER_ID,
  makeCeremonyHarness,
  type CeremonyHarness,
} from '../../test/support/bff-ceremony-fixtures';
import {
  changeSessionPassword,
  cookieSession,
  recordStepUp,
  verifyCurrentPassword,
} from './bff-ceremony-credential.helper';
import { CEREMONY_CODES } from './bff-ceremony-errors.helper';
import { BFF_COOKIE } from './bff-http-policy.helper';

const codeOf = (error: unknown): unknown =>
  ((error as { getResponse(): { code?: string } }).getResponse() ?? {}).code;

function requestWith(h: CeremonyHarness, handle: string | null, csrf = true) {
  const headers: Record<string, string> = {
    origin: PORTAL_ORIGIN,
    'sec-fetch-site': 'same-origin',
    'sec-fetch-mode': 'cors',
    'sec-fetch-dest': 'empty',
    'content-type': 'application/json',
  };
  if (handle) headers.cookie = `${BFF_COOKIE}=${handle}`;
  if (handle && csrf) headers['x-bp-csrf'] = h.policy.csrfToken(handle);
  return {
    method: 'POST',
    headers,
    rawHeaders: Object.entries(headers).flat(),
  } as never;
}

describe('INV-SEC-030 current-password ceremonies', () => {
  let h: CeremonyHarness;
  const principal = (over: Record<string, unknown> = {}) => ({
    userId: USER_ID,
    email: 'teacher@school.example',
    tenant_id: TENANT_ID,
    sessionId: 'provider-session-1',
    ...over,
  });
  const session = (over: Record<string, unknown> = {}) =>
    ({ handle: 'unused', principal: principal(over), material: {} }) as never;

  beforeEach(() => {
    h = makeCeremonyHarness();
    h.directory.add();
  });

  describe('cookieSession', () => {
    it('authenticates the cookie behind an ordinary request and re-asserts its contract', async () => {
      const { handle } = h.crypto.createHandle();
      h.authenticator.authenticateWithMaterial.mockResolvedValue({
        principal: principal(),
        material: { binding: {} },
      });
      const found = await cookieSession(h.components, requestWith(h, handle));
      expect(found.handle).toBe(handle);
      expect(found.principal.userId).toBe(USER_ID);
      expect(h.authenticator.authenticateWithMaterial).toHaveBeenCalledWith(
        handle,
      );
    });

    it('refuses a request with no cookie, a missing CSRF value, or another origin', async () => {
      const { handle } = h.crypto.createHandle();
      await expect(
        cookieSession(h.components, requestWith(h, null)),
      ).rejects.toMatchObject({ status: 401 });
      await expect(
        cookieSession(h.components, requestWith(h, handle, false)),
      ).rejects.toMatchObject({ status: 403 });
      expect(h.authenticator.authenticateWithMaterial).not.toHaveBeenCalled();
    });
  });

  describe('verifyCurrentPassword', () => {
    it('proves the password, validates then ends the throwaway session, and resets the budget', async () => {
      await verifyCurrentPassword(h.components, session(), OLD_PASSWORD);
      expect(h.provider.grants).toEqual(['teacher@school.example']);
      expect(h.strategy.validateProviderAccessToken).toHaveBeenCalledWith(
        expect.stringMatching(/^throwaway-access-/),
        { recordSession: false },
      );
      expect(h.provider.signedOut).toHaveLength(1);
      expect(h.store.budgets.has(USER_ID)).toBe(false);
    });

    it('answers a wrong password with one code, counts it, and locks the account budget', async () => {
      for (let attempt = 1; attempt <= 5; attempt++) {
        const error = await verifyCurrentPassword(
          h.components,
          session(),
          'wrong',
        ).catch((e) => e);
        expect(error).toMatchObject({ status: 401 });
        expect(codeOf(error)).toBe(CEREMONY_CODES.currentPasswordInvalid);
      }
      expect(h.provider.grants).toHaveLength(5);
      const locked = await verifyCurrentPassword(
        h.components,
        session(),
        OLD_PASSWORD, // even the RIGHT password is not asked while locked
      ).catch((e) => e);
      expect(locked).toMatchObject({ status: 429 });
      expect(codeOf(locked)).toBe(CEREMONY_CODES.verificationLocked);
      expect(h.provider.grants).toHaveLength(5);
    });

    it('refuses a password that belongs to another account and still ends that session', async () => {
      h.provider.sub = '99999999-9999-4999-8999-999999999999';
      await expect(
        verifyCurrentPassword(h.components, session(), OLD_PASSWORD),
      ).rejects.toMatchObject({ status: 401 });
      expect(h.provider.signedOut).toHaveLength(1);
    });

    it('treats a refused throwaway account as a wrong password and an outage as unavailable', async () => {
      const { UnauthorizedException } = jest.requireActual('@nestjs/common');
      h.strategy.validateProviderAccessToken.mockRejectedValueOnce(
        new UnauthorizedException('Account is locked'),
      );
      await expect(
        verifyCurrentPassword(h.components, session(), OLD_PASSWORD),
      ).rejects.toMatchObject({ status: 401 });
      h.provider.unavailable = true;
      const outage = await verifyCurrentPassword(
        h.components,
        session(),
        OLD_PASSWORD,
      ).catch((e) => e);
      expect(outage).toMatchObject({ status: 503 });
      expect(h.provider.signedOut).toHaveLength(1); // only the first had a session
    });

    it("needs the session's own address and spends no attempt without one", async () => {
      await expect(
        verifyCurrentPassword(h.components, session({ email: null }), 'x'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(h.store.budgets.size).toBe(0);
    });
  });

  describe('recordStepUp', () => {
    it("stamps the proof on the cookie session's OWN provider session", async () => {
      const result = await recordStepUp(
        h.components,
        session(),
        OLD_PASSWORD,
        () => h.clock.now,
      );
      expect(h.effects.reauthed).toEqual([
        {
          tenantId: TENANT_ID,
          userId: USER_ID,
          sessionId: 'provider-session-1',
          at: new Date(h.clock.now),
        },
      ]);
      expect(result).toEqual({
        reauthenticatedAt: new Date(h.clock.now).toISOString(),
        validForSeconds: 900,
      });
      // Never the throwaway grant's session.
      expect(JSON.stringify(h.effects.reauthed)).not.toContain('throwaway');
    });

    it('needs a school account and a provider session before asking for a password', async () => {
      await expect(
        recordStepUp(h.components, session({ tenant_id: null }), 'x', () => 0),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        recordStepUp(h.components, session({ sessionId: null }), 'x', () => 0),
      ).rejects.toMatchObject({ status: 503 });
      expect(h.provider.grants).toHaveLength(0);
    });

    it('records nothing for a wrong password', async () => {
      await expect(
        recordStepUp(h.components, session(), 'wrong', () => 0),
      ).rejects.toMatchObject({ status: 401 });
      expect(h.effects.reauthed).toHaveLength(0);
    });
  });

  describe('changeSessionPassword', () => {
    const replacement = {
      handle: 'new-handle',
      principal: { sessionId: 'provider-session-2' },
    };
    const change = (
      input = { currentPassword: OLD_PASSWORD, newPassword: GOOD_PASSWORD },
    ) => changeSessionPassword(h.components, h.mail, session(), input);

    it('changes the credential, ends portal sessions, mints the replacement, THEN ends the other native sessions', async () => {
      const order: string[] = [];
      const set = h.admin.setPassword.bind(h.admin);
      h.admin.setPassword = (...args) => {
        order.push('provider');
        return set(...args);
      };
      const portal = h.effects.revokePortalSessions.bind(h.effects);
      h.effects.revokePortalSessions = (id) => {
        order.push('portal');
        return portal(id);
      };
      const native = h.effects.terminateOtherNativeSessions.bind(h.effects);
      h.effects.terminateOtherNativeSessions = (id, keep) => {
        order.push('native');
        return native(id, keep);
      };
      h.lifecycle.passwordLogin.mockImplementation(() => {
        order.push('login');
        return Promise.resolve(replacement);
      });

      await expect(change()).resolves.toBe(replacement);

      expect(order).toEqual(['provider', 'portal', 'login', 'native']);
      expect(h.admin.passwords.get(USER_ID)).toBe(GOOD_PASSWORD);
      expect(h.lifecycle.passwordLogin).toHaveBeenCalledWith(
        'teacher@school.example',
        GOOD_PASSWORD,
      );
      // The replacement's own provider session is the one native session kept,
      // and no per-user cutoff is written (it would reject the fresh token).
      expect(h.effects.nativeTerminated).toEqual([
        { userId: USER_ID, keep: 'provider-session-2' },
      ]);
      expect(h.effects.revoked).toEqual([]);
      expect(h.effects.cleared).toEqual([USER_ID]);
      expect(h.capture.messages.map((m) => m.kind)).toEqual([
        'password_changed',
      ]);
      expect(h.admin.setCalls[0].confirmEmail).toBe(false);
    });

    it('rejects a weak or unchanged password before spending a verification attempt', async () => {
      await expect(
        change({ currentPassword: OLD_PASSWORD, newPassword: 'short' }),
      ).rejects.toMatchObject({ status: 400 });
      const same = await change({
        currentPassword: GOOD_PASSWORD,
        newPassword: GOOD_PASSWORD,
      }).catch((e) => e);
      expect(codeOf(same)).toBe(CEREMONY_CODES.passwordRejected);
      expect(h.provider.grants).toHaveLength(0);
      expect(h.store.budgets.size).toBe(0);
    });

    it('changes nothing for a wrong current password', async () => {
      await expect(
        change({ currentPassword: 'wrong', newPassword: GOOD_PASSWORD }),
      ).rejects.toMatchObject({ status: 401 });
      expect(h.admin.setCalls).toHaveLength(0);
      expect(h.effects.portalRevoked).toHaveLength(0);
    });

    it('keeps every session when the provider refuses, and reports an unknown outcome as such', async () => {
      h.admin.passwordOutcomes = ['rejected', 'unavailable'];
      const rejected = await change().catch((e) => e);
      expect(codeOf(rejected)).toBe(CEREMONY_CODES.passwordRejected);
      const unknown = await change().catch((e) => e);
      expect(codeOf(unknown)).toBe(CEREMONY_CODES.passwordIndeterminate);
      expect(h.effects.portalRevoked).toHaveLength(0);
      expect(h.effects.nativeTerminated).toHaveLength(0);
    });

    it('retries each session step once and refuses to leave an old session alive', async () => {
      h.lifecycle.passwordLogin.mockResolvedValue(replacement);
      h.effects.failPortal = 1;
      h.effects.failNative = 1;
      await expect(change()).resolves.toBe(replacement);
      expect(h.effects.portalRevoked).toEqual([USER_ID]);
      expect(h.effects.nativeTerminated).toHaveLength(1);

      h.effects.failPortal = 2;
      const portal = await change({
        currentPassword: OLD_PASSWORD,
        newPassword: 'N3w!Passphrase#Other9',
      }).catch((e) => e);
      expect(portal).toMatchObject({ status: 503 });
      expect(h.lifecycle.passwordLogin).toHaveBeenCalledTimes(1); // nothing minted

      h.effects.failNative = 2;
      const native = await change({
        currentPassword: OLD_PASSWORD,
        newPassword: 'N3w!Passphrase#Other8',
      }).catch((e) => e);
      expect(native).toMatchObject({ status: 503 });
      expect(h.lifecycle.passwordLogin).toHaveBeenCalledTimes(2);
    });

    it('still succeeds, with no replacement, when the fresh exchange fails, and ends every native session', async () => {
      h.lifecycle.passwordLogin.mockRejectedValue(new Error('provider outage'));
      await expect(change()).resolves.toBeNull();
      expect(h.admin.passwords.get(USER_ID)).toBe(GOOD_PASSWORD);
      expect(h.effects.portalRevoked).toEqual([USER_ID]);
      expect(h.effects.nativeTerminated).toEqual([
        { userId: USER_ID, keep: null },
      ]);
    });
  });
});
