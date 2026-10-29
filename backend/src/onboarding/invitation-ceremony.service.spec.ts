import { Logger } from '@nestjs/common';
import {
  GOOD_PASSWORD,
  OLD_PASSWORD,
  PORTAL_ORIGIN,
  USER_ID,
  makeCeremonyHarness,
  type CeremonyHarness,
} from '../../test/support/bff-ceremony-fixtures';
import type { BffCeremonyRuntime } from '../auth/bff-ceremony.runtime';
import { BFF_COOKIE } from '../auth/bff-http-policy.helper';
import { InvitationCeremonyService } from './invitation-ceremony.service';
import { double } from '../../test/support/test-double';

const TOKEN = 'a1b2c3d4'.repeat(8);
const NEW_USER = '60000000-0000-4000-8000-000000000001';
const invitation = (over: Record<string, unknown> = {}) => ({
  id: 'inv-1',
  tenant_id: 'tenant-1',
  email: 'New.Admin@School.Example',
  display_name: 'New Admin',
  username: 'new.admin',
  role: 'org_admin',
  status: 'pending',
  invitation_token: TOKEN,
  expires_at: new Date(Date.now() + 3_600_000),
  ...over,
});
const codeOf = (error: unknown): unknown =>
  ((error as { getResponse(): { code?: string } }).getResponse() ?? {}).code;

describe('INV-SEC-030 invitation ceremony', () => {
  let h: CeremonyHarness;
  let service: InvitationCeremonyService;
  const findFirst = jest.fn();
  const acceptInvitation = jest.fn();
  const response = { set: jest.fn() };

  function request(extra: Record<string, string> = {}, method = 'POST') {
    const headers: Record<string, string> = {
      origin: PORTAL_ORIGIN,
      'sec-fetch-site': 'same-origin',
      'sec-fetch-mode': 'cors',
      'sec-fetch-dest': 'empty',
      'content-type': 'application/json',
      ...extra,
    };
    return {
      method,
      headers,
      rawHeaders: Object.entries(headers).flat(),
    } as never;
  }
  const accept = (password = GOOD_PASSWORD, token = TOKEN) =>
    service.accept(request(), response, { token, password });

  beforeEach(() => {
    h = makeCeremonyHarness();
    h.admin.nextUserId = NEW_USER;
    findFirst.mockReset().mockResolvedValue(invitation());
    acceptInvitation.mockReset().mockResolvedValue({ success: true });
    response.set.mockReset();
    h.provider.passwords.set('new.admin@school.example', OLD_PASSWORD);
    service = new InvitationCeremonyService(
      double<BffCeremonyRuntime>({ components: h.components }),
      { user_invitations_v2: { findFirst } } as never,
      { acceptInvitation } as never,
    );
  });
  afterEach(() => jest.restoreAllMocks());

  describe('preview', () => {
    it('shows only the allowlisted fields of a pending, unexpired invitation', async () => {
      const preview = await service.preview(request(), response, {
        token: TOKEN,
      });
      expect(preview).toEqual({
        username: 'new.admin',
        display_name: 'New Admin',
        email: 'New.Admin@School.Example',
        role: 'org_admin',
        status: 'pending',
        expires_at: expect.any(Date),
      });
      expect(JSON.stringify(preview)).not.toContain(TOKEN);
      expect(findFirst).toHaveBeenCalledWith({
        where: { invitation_token: TOKEN, status: 'pending' },
        omit: { school_id: true },
      });
      expect(response.set).toHaveBeenCalledWith(
        expect.objectContaining({ 'Cache-Control': 'private, no-store' }),
      );
    });

    it('answers every unusable invitation with one refusal and a storage fault as unavailable', async () => {
      findFirst.mockResolvedValueOnce(null);
      const unknown = await service
        .preview(request(), response, { token: TOKEN })
        .catch((e) => e);
      findFirst.mockResolvedValueOnce(
        invitation({ expires_at: new Date(Date.now() - 1000) }),
      );
      const expired = await service
        .preview(request(), response, { token: TOKEN })
        .catch((e) => e);
      for (const error of [unknown, expired]) {
        expect(error).toMatchObject({ status: 401 });
        expect(codeOf(error)).toBe('CEREMONY_LINK_INVALID');
      }
      findFirst.mockRejectedValueOnce(new Error('db down at 10.0.0.9'));
      const outage = await service
        .preview(request(), response, { token: TOKEN })
        .catch((e) => e);
      expect(outage).toMatchObject({ status: 503 });
      expect(outage.message).not.toContain('10.0.0.9');
    });

    it('applies the ceremony policy first and is unavailable while ceremonies are disabled', async () => {
      await expect(
        service.preview(request({ origin: 'https://evil.example' }), response, {
          token: TOKEN,
        }),
      ).rejects.toMatchObject({ status: 403 });
      expect(findFirst).not.toHaveBeenCalled();
      const off = new InvitationCeremonyService(
        double<BffCeremonyRuntime>({ components: null }),
        { user_invitations_v2: { findFirst } } as never,
        { acceptInvitation } as never,
      );
      await expect(
        off.preview(request(), response, { token: TOKEN }),
      ).rejects.toMatchObject({ status: 503 });
      await expect(
        off.accept(request(), response, {
          token: TOKEN,
          password: GOOD_PASSWORD,
        }),
      ).rejects.toMatchObject({ status: 503 });
    });
  });

  describe('accept', () => {
    it('creates the confirmed account for the INVITED mailbox, then runs the acceptance', async () => {
      const order: string[] = [];
      const create = h.admin.createUser.bind(h.admin);
      h.admin.createUser = (input) => {
        order.push('create');
        return create(input);
      };
      acceptInvitation.mockImplementation(() => {
        order.push('accept');
        return Promise.resolve({ success: true });
      });

      await expect(accept()).resolves.toEqual({ accepted: true });

      expect(order).toEqual(['create', 'accept']);
      expect(h.admin.created[0]).toEqual({
        email: 'new.admin@school.example',
        password: GOOD_PASSWORD,
        confirmEmail: true,
        userMetadata: { full_name: 'New Admin', username: 'new.admin' },
        appMetadata: { invitation_id: 'inv-1' },
      });
      expect(acceptInvitation).toHaveBeenCalledWith(
        { sub: NEW_USER, email: 'new.admin@school.example' },
        { invitationToken: TOKEN },
      );
      expect(h.admin.deleted).toEqual([]);
    });

    it('checks the password policy first and refuses unusable invitations before creating anything', async () => {
      await expect(accept('short')).rejects.toMatchObject({ status: 400 });
      expect(findFirst).not.toHaveBeenCalled();

      findFirst.mockResolvedValueOnce(null);
      await expect(accept()).rejects.toMatchObject({ status: 401 });
      findFirst.mockResolvedValueOnce(
        invitation({ expires_at: new Date(Date.now() - 1) }),
      );
      await expect(accept()).rejects.toMatchObject({ status: 401 });
      findFirst.mockResolvedValueOnce(invitation({ email: null }));
      const noEmail = await accept().catch((e) => e);
      expect(noEmail).toMatchObject({ status: 403 });
      expect(codeOf(noEmail)).toBe('INVITATION_UNAVAILABLE');
      findFirst.mockResolvedValueOnce(invitation({ role: 'teacher' }));
      await expect(accept()).rejects.toMatchObject({ status: 403 });
      expect(h.admin.created).toHaveLength(0);
      expect(acceptInvitation).not.toHaveBeenCalled();
    });

    it('maps the provider refusing the new account', async () => {
      h.admin.createOutcomes = [
        { outcome: 'rejected' },
        { outcome: 'unavailable' },
      ];
      const rejected = await accept().catch((e) => e);
      expect(rejected).toMatchObject({ status: 400 });
      expect(codeOf(rejected)).toBe('PASSWORD_UPDATE_REJECTED');
      await expect(accept()).rejects.toMatchObject({ status: 503 });
      expect(acceptInvitation).not.toHaveBeenCalled();
    });

    describe('when the account already exists', () => {
      beforeEach(() => {
        h.admin.createOutcomes = [{ outcome: 'exists' }];
      });

      it('resumes ONLY the account this very invitation created, for the password it already holds', async () => {
        h.directory.add({
          id: NEW_USER,
          email: 'new.admin@school.example',
          invitationMarker: 'inv-1',
        });
        await expect(accept(OLD_PASSWORD)).resolves.toEqual({ accepted: true });
        // Proof of the held password, then the throwaway session is ended.
        expect(h.provider.grants).toEqual(['new.admin@school.example']);
        expect(h.provider.signedOut).toHaveLength(1);
        expect(acceptInvitation).toHaveBeenCalledWith(
          { sub: NEW_USER, email: 'new.admin@school.example' },
          { invitationToken: TOKEN },
        );
        expect(h.admin.setCalls).toHaveLength(0); // never re-set a password
      });

      it('never takes over a different password holder', async () => {
        h.directory.add({
          id: NEW_USER,
          email: 'new.admin@school.example',
          invitationMarker: 'inv-1',
        });
        const error = await accept('Different!Passw0rd#9').catch((e) => e);
        expect(error).toMatchObject({ status: 401 });
        expect(codeOf(error)).toBe('CURRENT_PASSWORD_INVALID');
        expect(acceptInvitation).not.toHaveBeenCalled();
        expect(h.admin.deleted).toEqual([]);
      });

      it('never adopts an account it did not create or cannot see', async () => {
        h.directory.add({
          id: NEW_USER,
          email: 'new.admin@school.example',
          invitationMarker: null,
        });
        const error = await accept(OLD_PASSWORD).catch((e) => e);
        expect(error).toMatchObject({ status: 409 });
        expect(codeOf(error)).toBe('ACCOUNT_EXISTS');
        h.directory.accounts.clear();
        h.admin.createOutcomes = [{ outcome: 'exists' }];
        await expect(accept(OLD_PASSWORD)).rejects.toMatchObject({
          status: 409,
        });
        h.directory.add({
          id: NEW_USER,
          email: 'new.admin@school.example',
          invitationMarker: 'another-invitation',
        });
        h.admin.createOutcomes = [{ outcome: 'exists' }];
        await expect(accept(OLD_PASSWORD)).rejects.toMatchObject({
          status: 409,
        });
        expect(acceptInvitation).not.toHaveBeenCalled();
        expect(h.admin.deleted).toEqual([]);
        expect(h.provider.grants).toHaveLength(0);
      });
    });

    describe('when the acceptance fails', () => {
      it('removes the account it just created and reports a spent link as such', async () => {
        acceptInvitation.mockResolvedValue({
          success: false,
          error: 'Invitation is no longer available',
        });
        const error = await accept().catch((e) => e);
        expect(error).toMatchObject({ status: 401 });
        expect(codeOf(error)).toBe('CEREMONY_LINK_INVALID');
        expect(h.admin.deleted).toEqual([NEW_USER]);
      });

      it('surfaces only the guard message otherwise, and warns when the rollback is unconfirmed', async () => {
        const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
        h.admin.deleteOk = false;
        acceptInvitation.mockResolvedValue({
          success: false,
          error: 'This account already belongs to a different tenant',
        });
        const error = await accept().catch((e) => e);
        expect(error).toMatchObject({ status: 403 });
        expect(error.message).toBe(
          'This account already belongs to a different tenant',
        );
        expect(warn).toHaveBeenCalledWith(
          'Account created for a failed acceptance was kept',
        );
        acceptInvitation.mockResolvedValue({ success: false });
        h.admin.deleteOk = true;
        const bare = await accept().catch((e) => e);
        expect(bare.message).toBe('Invitation could not be accepted');
      });

      it('keeps a resumed account that an earlier attempt created', async () => {
        h.admin.createOutcomes = [{ outcome: 'exists' }];
        h.directory.add({
          id: NEW_USER,
          email: 'new.admin@school.example',
          invitationMarker: 'inv-1',
        });
        acceptInvitation.mockResolvedValue({
          success: false,
          error: 'Invitation has expired',
        });
        await expect(accept(OLD_PASSWORD)).rejects.toMatchObject({
          status: 401,
        });
        expect(h.admin.deleted).toEqual([]);
      });
    });
  });

  it('never reads a cookie as authority', async () => {
    const withCookie = request({
      cookie: `${BFF_COOKIE}=${h.crypto.createHandle().handle}`,
    });
    await expect(
      service.accept(withCookie, response, {
        token: TOKEN,
        password: GOOD_PASSWORD,
      }),
    ).resolves.toEqual({ accepted: true });
    expect(h.authenticator.authenticateWithMaterial).not.toHaveBeenCalled();
    expect(USER_ID).toBeDefined();
  });
});
