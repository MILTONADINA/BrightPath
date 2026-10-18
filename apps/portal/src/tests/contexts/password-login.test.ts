/**
 * INV-SEC-028 / INV-SEC-020 — one email/password exchange. Web-session mode
 * never reaches the browser provider client; legacy mode never leaks provider
 * detail; sign-out succeeds only on a confirmed server revocation.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  bff: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  signIn: vi.fn(),
}));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { auth: { signInWithPassword: mocks.signIn } },
}));
vi.mock('@/lib/auth/web-session/mode', () => ({
  isBffWebSessionMode: mocks.bff,
}));
vi.mock('@/lib/auth/web-session/store', () => ({
  getWebSessionStore: () => ({ login: mocks.login, logout: mocks.logout }),
}));

import { passwordLogin, webSessionSignOut } from '@/contexts/password-login';

describe('passwordLogin', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('web-session mode', () => {
    beforeEach(() => mocks.bff.mockReturnValue(true));

    it('resolves null on sign-in and never touches the provider client', async () => {
      mocks.login.mockResolvedValue('signed-in');
      await expect(passwordLogin('a@b.example', 'pw')).resolves.toBeNull();
      expect(mocks.login).toHaveBeenCalledWith('a@b.example', 'pw');
      expect(mocks.signIn).not.toHaveBeenCalled();
    });

    it('maps invalid credentials to the identity-opaque marker', async () => {
      mocks.login.mockResolvedValue('invalid');
      await expect(passwordLogin('a@b.example', 'pw')).resolves.toBe('invalid');
    });

    it.each([
      ['throttled', /wait a minute/i],
      ['unavailable', /temporarily unavailable/i],
    ])('turns %s into a user-safe Error', async (outcome, copy) => {
      mocks.login.mockResolvedValue(outcome);
      const result = await passwordLogin('a@b.example', 'pw');
      expect(result).toBeInstanceOf(Error);
      expect((result as Error).message).toMatch(copy);
      expect(mocks.signIn).not.toHaveBeenCalled();
    });
  });

  describe('legacy mode', () => {
    beforeEach(() => mocks.bff.mockReturnValue(false));

    it('resolves null when the provider accepts the password', async () => {
      mocks.signIn.mockResolvedValue({ error: null });
      await expect(passwordLogin('a@b.example', 'pw')).resolves.toBeNull();
      expect(mocks.login).not.toHaveBeenCalled();
    });

    it('hides provider detail for both a returned and a thrown failure', async () => {
      mocks.signIn.mockResolvedValueOnce({
        error: { message: 'User not found: a@b.example' },
      });
      await expect(passwordLogin('a@b.example', 'pw')).resolves.toBe('invalid');
      mocks.signIn.mockRejectedValueOnce(new Error('network: a@b.example'));
      await expect(passwordLogin('a@b.example', 'pw')).resolves.toBe('invalid');
    });
  });
});

describe('webSessionSignOut', () => {
  it('resolves only when the server confirmed the revocation', async () => {
    mocks.logout.mockResolvedValue(true);
    await expect(webSessionSignOut()).resolves.toBeUndefined();
  });

  it('rejects, never reporting success, when revocation was not confirmed', async () => {
    mocks.logout.mockResolvedValue(false);
    await expect(webSessionSignOut()).rejects.toThrow(/could not reach the server/i);
  });
});
