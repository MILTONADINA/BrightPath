import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GENERIC_LOGIN_FAILURE } from '@/lib/auth/primary-auth-errors';
import { AUTH_OPERATION_DISABLED } from '@/lib/auth/authService';

const { auth, web } = vi.hoisted(() => ({
  auth: {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    getSession: vi.fn(),
    resetPasswordForEmail: vi.fn(),
  },
  web: {
    webSessionLogin: vi.fn(),
    requestRecovery: vi.fn(),
    currentWebSessionPrincipal: vi.fn(() => null),
    webSessionStatus: vi.fn(),
    webSessionRefresh: vi.fn(),
  },
}));

vi.mock('@/lib/auth/supabase-client', () => ({ supabase: { auth } }));
vi.mock('@/lib/api/auth/web-session', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/auth/web-session')>(
    '@/lib/api/auth/web-session',
  );
  return { ...actual, ...web };
});

import {
  getSession,
  resetPasswordForEmail,
  signInWithPassword,
  signUp,
} from '@/lib/auth/authService';
import { WebSessionError } from '@/lib/api/auth/web-session';

const principal = {
  userId: 'user-1',
  tenantId: 'tenant-1',
  role: 'teacher',
  mustChangePassword: false,
  assurance: 'aal1' as const,
  mfaRequired: false,
};

describe('authentication service integration boundary', () => {
  beforeEach(() => vi.clearAllMocks());

  it('refuses self-service sign-up without a provider request', async () => {
    await expect(
      signUp({ email: 'amina@example.com', password: 'safe-password', fullName: 'Amina Kamau' }),
    ).rejects.toThrow(AUTH_OPERATION_DISABLED);
    expect(auth.signUp).not.toHaveBeenCalled();
    expect(web.webSessionLogin).not.toHaveBeenCalled();
  });

  it('does not surface a provider sign-up failure', async () => {
    auth.signUp.mockResolvedValue({ data: null, error: new Error('email already registered') });
    await expect(signUp({ email: 'used@example.com', password: 'safe-password' })).rejects.toThrow(
      AUTH_OPERATION_DISABLED,
    );
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it('maps password sign-in credentials through the BFF, not the provider', async () => {
    web.webSessionLogin.mockResolvedValue(principal);
    const result = await signInWithPassword('amina@example.com', 'safe-password');
    expect(web.webSessionLogin).toHaveBeenCalledWith('amina@example.com', 'safe-password');
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    expect(result.session).toBeNull();
    expect(JSON.stringify(result)).not.toContain('access_token');
    expect(JSON.stringify(result)).not.toContain('provider-');
  });

  it('keeps password sign-in failures identity-opaque, except an outage', async () => {
    web.webSessionLogin.mockRejectedValueOnce(new Error('user does not exist'));
    await expect(signInWithPassword('amina@example.com', 'wrong')).rejects.toThrow(GENERIC_LOGIN_FAILURE);
    const unavailable = new WebSessionError('unavailable', 503);
    web.webSessionLogin.mockRejectedValueOnce(unavailable);
    await expect(signInWithPassword('amina@example.com', 'wrong')).rejects.toBe(unavailable);
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it('never unwraps a provider session into the browser', async () => {
    auth.getSession.mockResolvedValue({ data: { session: { access_token: 'token-1' } }, error: null });
    await expect(getSession()).resolves.toBeNull();
    expect(auth.getSession).not.toHaveBeenCalled();
  });

  it('requests recovery through the BFF and does not choose a redirect', async () => {
    web.requestRecovery.mockResolvedValue(undefined);
    await resetPasswordForEmail('amina@example.com');
    expect(web.requestRecovery).toHaveBeenCalledWith('amina@example.com');
    expect(auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });
});
