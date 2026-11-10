import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { auth } = vi.hoisted(() => ({
  auth: {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    getSession: vi.fn(),
    resetPasswordForEmail: vi.fn(),
  },
}));

vi.mock('@/lib/auth/supabase-client', () => ({ supabase: { auth } }));

import {
  getSession,
  resetPasswordForEmail,
  signInWithPassword,
  signUp,
} from '@/lib/auth/authService';

describe('authentication service integration boundary', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllEnvs());

  // BP-TENANT-PROVISION-001: the sign-up cases pin the legacy provider path, kept only when the BFF is disabled.
  it('maps sign-up fields into the canonical auth request', async () => {
    vi.stubEnv('VITE_BFF_WEB_SESSION', 'false');
    auth.signUp.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
    await signUp({ email: 'amina@example.com', password: 'safe-password', fullName: 'Amina Kamau' });
    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'amina@example.com',
      password: 'safe-password',
      options: { data: { full_name: 'Amina Kamau' } },
    });
  });

  it('propagates sign-up failures', async () => {
    vi.stubEnv('VITE_BFF_WEB_SESSION', 'false');
    const failure = new Error('email already registered');
    auth.signUp.mockResolvedValue({ data: null, error: failure });
    await expect(signUp({ email: 'used@example.com', password: 'safe-password' })).rejects.toBe(failure);
  });

  it('maps password sign-in credentials', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
    await signInWithPassword('amina@example.com', 'safe-password');
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'amina@example.com',
      password: 'safe-password',
    });
  });

  it('keeps password sign-in provider failures identity-opaque', async () => {
    const failure = new Error('user does not exist');
    auth.signInWithPassword.mockResolvedValue({ data: null, error: failure });
    await expect(signInWithPassword('amina@example.com', 'wrong')).rejects.toThrow(
      'Invalid email or password',
    );
  });

  it('unwraps the current session from the provider envelope', async () => {
    const session = { access_token: 'token-1' };
    auth.getSession.mockResolvedValue({ data: { session }, error: null });
    await expect(getSession()).resolves.toBe(session);
  });

  it('uses the reset-password callback route by default', async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    await resetPasswordForEmail('amina@example.com');
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith(
      'amina@example.com',
      { redirectTo: `${window.location.origin}/reset-password` },
    );
  });
});
