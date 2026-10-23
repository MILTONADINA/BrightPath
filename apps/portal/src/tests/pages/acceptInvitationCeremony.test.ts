/**
 * INV-SEC-030: direct contract of the invitation ceremony outcomes. The server
 * creates the account and accepts the invitation; the browser then signs in
 * through the ordinary cookie login and never holds a provider session.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  acceptInvitation: vi.fn(),
  login: vi.fn(),
  authenticatedAccept: vi.fn(),
}));

vi.mock('@/lib/auth/web-session/ceremony-service', () => ({
  getCeremonyService: () => ({ acceptInvitation: mocks.acceptInvitation }),
}));
vi.mock('@/lib/auth/usernameAuth', () => ({ loginWithUsernameOrEmail: mocks.login }));
vi.mock('@/lib/api/setup', () => ({
  setupService: { acceptInvitation: mocks.authenticatedAccept },
}));

import {
  acceptInvitationInWebSession,
  acceptInvitationWithExistingAccount,
} from '@/pages/acceptInvitationCeremony';

const TOKEN = 'a1'.repeat(32);

describe('acceptInvitationInWebSession', () => {
  beforeEach(() => vi.resetAllMocks());

  it('accepts on the server and then signs in with the same credentials', async () => {
    mocks.acceptInvitation.mockResolvedValue({ ok: true });
    mocks.login.mockResolvedValue({ success: true });
    await expect(acceptInvitationInWebSession(TOKEN, 'a@b.test', 'pw')).resolves.toEqual({
      kind: 'accepted',
    });
    expect(mocks.acceptInvitation).toHaveBeenCalledWith(TOKEN, 'pw');
    expect(mocks.login).toHaveBeenCalledWith('a@b.test', 'pw');
  });

  it('reports an accepted account whose follow-up sign-in failed, never a failure', async () => {
    mocks.acceptInvitation.mockResolvedValue({ ok: true });
    mocks.login.mockResolvedValue({ success: false, error: 'boom' });
    const outcome = await acceptInvitationInWebSession(TOKEN, 'a@b.test', 'pw');
    expect(outcome.kind).toBe('accepted-sign-in');
  });

  it('routes an existing mailbox account to the sign-in path without signing in', async () => {
    mocks.acceptInvitation.mockResolvedValue({ ok: false, failure: { kind: 'account-exists' } });
    const outcome = await acceptInvitationInWebSession(TOKEN, 'a@b.test', 'pw');
    expect(outcome.kind).toBe('existing-account');
    expect(mocks.login).not.toHaveBeenCalled();
  });

  it('marks only an invalid link as spent', async () => {
    mocks.acceptInvitation.mockResolvedValue({ ok: false, failure: { kind: 'link-invalid' } });
    await expect(acceptInvitationInWebSession(TOKEN, 'a@b.test', 'pw')).resolves.toMatchObject({
      kind: 'failed',
      linkSpent: true,
    });
    mocks.acceptInvitation.mockResolvedValue({ ok: false, failure: { kind: 'password-rejected' } });
    await expect(acceptInvitationInWebSession(TOKEN, 'a@b.test', 'pw')).resolves.toMatchObject({
      kind: 'failed',
      linkSpent: false,
    });
    expect(mocks.login).not.toHaveBeenCalled();
  });
});

describe('acceptInvitationWithExistingAccount', () => {
  beforeEach(() => vi.resetAllMocks());

  it('does not touch the invitation when sign-in fails', async () => {
    mocks.login.mockResolvedValue({ success: false, error: 'Wrong password' });
    await expect(
      acceptInvitationWithExistingAccount(TOKEN, 'a@b.test', 'bad'),
    ).resolves.toEqual({ kind: 'failed', message: 'Wrong password', linkSpent: false });
    expect(mocks.authenticatedAccept).not.toHaveBeenCalled();
  });

  it('accepts through the authenticated route after signing in', async () => {
    mocks.login.mockResolvedValue({ success: true });
    mocks.authenticatedAccept.mockResolvedValue(undefined);
    await expect(
      acceptInvitationWithExistingAccount(TOKEN, 'a@b.test', 'pw'),
    ).resolves.toEqual({ kind: 'accepted' });
    expect(mocks.authenticatedAccept).toHaveBeenCalledWith(TOKEN);
  });

  it('keeps the link unspent and surfaces the detail when acceptance throws', async () => {
    mocks.login.mockResolvedValue({ success: true });
    mocks.authenticatedAccept.mockRejectedValue(new Error('Invitation expired'));
    await expect(
      acceptInvitationWithExistingAccount(TOKEN, 'a@b.test', 'pw'),
    ).resolves.toEqual({
      kind: 'failed',
      message: 'Failed to accept invitation: Invitation expired',
      linkSpent: false,
    });
  });
});
