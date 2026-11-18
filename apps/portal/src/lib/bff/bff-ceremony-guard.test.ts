import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const authMock = vi.hoisted(() => {
  const ok = () => Promise.resolve({ data: { user: null, session: null }, error: null });
  return {
    getUser: vi.fn(ok),
    getSession: vi.fn(ok),
    signUp: vi.fn(ok),
    signInWithPassword: vi.fn(ok),
    signInWithOAuth: vi.fn(ok),
    resetPasswordForEmail: vi.fn(ok),
    updateUser: vi.fn(ok),
    exchangeCodeForSession: vi.fn(ok),
    verifyOtp: vi.fn(ok),
    resend: vi.fn(ok),
    refreshSession: vi.fn(ok),
    signOut: vi.fn(() => Promise.resolve({ error: null })),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
  };
});

const web = vi.hoisted(() => ({
  webSessionLogin: vi.fn(),
  webSessionStatus: vi.fn(),
  currentWebSessionPrincipal: vi.fn(() => null as null),
  webSessionRefresh: vi.fn(),
  requestRecovery: vi.fn(),
  webSessionLogout: vi.fn(),
}));

vi.mock('@/lib/api/auth/web-session', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/auth/web-session')>(
    '@/lib/api/auth/web-session',
  );
  return { ...actual, ...web };
});

vi.mock('@/lib/auth/supabase-client', () => ({ supabase: { auth: authMock } }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), interceptors: { response: { use: vi.fn() } } },
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

import {
  assertBrowserAuthCeremonyAllowed,
  BFF_CEREMONY_NEUTRAL_MESSAGE,
  BFF_CEREMONY_UNAVAILABLE,
  BffCeremonyUnavailableError,
  isBffCeremonyUnavailable,
  isBrowserAuthCeremonyAllowed,
} from './bff-ceremony-guard';
import * as core from '@/lib/api/auth/core';
import * as authService from '@/lib/auth/authService';
import * as servicesAuth from '@/lib/services/authService';
import { performReauth } from '@/lib/auth/reauth';
import { loginWithUsernameOrEmail } from '@/lib/auth/usernameAuth';
import { signUpInvitedUser, signInInvitedUser } from '@/pages/acceptInvitationHelpers';
import { signUpUser, SIGNUP_DISABLED_MESSAGE } from '@/contexts/auth-helpers';
import { WebSessionError } from '@/lib/api/auth/web-session';

function supabaseAuthCallCount(): number {
  return Object.values(authMock).reduce((n, fn) => n + fn.mock.calls.length, 0);
}

const principal = {
  userId: 'u1',
  tenantId: 't1',
  role: 'teacher',
  mustChangePassword: false,
  assurance: 'aal1' as const,
  mfaRequired: false,
};

/** Disabled ceremonies throw the one generic error and never touch the provider. */
const disabledCeremonies: Array<[string, () => Promise<unknown>]> = [
  ['core.signInWithOAuth', () => core.signInWithOAuth('google')],
  ['core.signUpWithEmail', () => core.signUpWithEmail('a@x.test', 'pw', 'A B', 'A', 'B', null)],
  ['authService.signInWithOAuth', () => authService.signInWithOAuth('google')],
  ['authService.updatePassword', () => authService.updatePassword('new-password-123')],
  ['authService.signUp', () => authService.signUp({ email: 'a@x.test', password: 'pw' })],
  ['authService.exchangeCodeForSession', () => authService.exchangeCodeForSession('code')],
  ['authService.verifyOtp', () => authService.verifyOtp('123456', 'email', 'a@x.test')],
  ['authService.resendVerificationEmail', () => authService.resendVerificationEmail('a@x.test')],
  ['authService.updateUser', () => authService.updateUser({ password: 'x' })],
  ['servicesAuth.signUp', () => servicesAuth.signUp({ email: 'a@x.test', password: 'pw' })],
  ['servicesAuth.signUpWithPhone', () => servicesAuth.signUpWithPhone({ email: 'a@x.test', password: 'pw', fullName: 'A', phone: '1' })],
  ['servicesAuth.updatePassword', () => servicesAuth.updatePassword('new-password-123')],
  ['servicesAuth.changePassword', () => servicesAuth.changePassword('old', 'new-password-123')],
  ['servicesAuth.signInWithOAuth', () => servicesAuth.signInWithOAuth('google')],
];

describe('FR-004 browser Auth ceremony guard', () => {
  beforeEach(() => {
    for (const fn of Object.values(authMock)) fn.mockClear();
    web.webSessionLogin.mockReset();
    web.webSessionStatus.mockReset();
    web.webSessionRefresh.mockReset();
    web.requestRecovery.mockReset();
    web.currentWebSessionPrincipal.mockReturnValue(null);
    web.webSessionLogin.mockResolvedValue(principal);
    web.webSessionStatus.mockResolvedValue(principal);
    web.requestRecovery.mockResolvedValue(undefined);
    web.webSessionRefresh.mockResolvedValue(principal);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('FR-004 the guard throws one coarse code with a neutral message that names no signal', () => {
    expect(() => assertBrowserAuthCeremonyAllowed('sign-up', { VITE_BFF_WEB_SESSION: 'true' }))
      .toThrow(BffCeremonyUnavailableError);
    try {
      assertBrowserAuthCeremonyAllowed('password-reset-request', { VITE_BFF_WEB_SESSION: 'true' });
    } catch (error) {
      const e = error as BffCeremonyUnavailableError;
      expect(e.code).toBe('BFF_CEREMONY_UNAVAILABLE');
      expect(e.message).toBe(BFF_CEREMONY_NEUTRAL_MESSAGE);
      expect(e.message).not.toMatch(/origin|csrf|cookie|token|supabase|provider|bearer|password-reset/i);
    }
  });

  it('FR-004 the guard is a no-op when BFF mode is off', () => {
    for (const value of [undefined, 'false', '', 'TRUE']) {
      const env = { VITE_BFF_WEB_SESSION: value } as Pick<ImportMetaEnv, 'VITE_BFF_WEB_SESSION'>;
      expect(() => assertBrowserAuthCeremonyAllowed('sign-up', env)).not.toThrow();
      expect(isBrowserAuthCeremonyAllowed(env)).toBe(true);
    }
    expect(isBrowserAuthCeremonyAllowed({ VITE_BFF_WEB_SESSION: 'true' })).toBe(false);
  });

  it.each(disabledCeremonies)(
    'FR-004 %s throws AUTH_OPERATION_DISABLED and never calls supabase.auth',
    async (_name, run) => {
      vi.stubEnv('VITE_BFF_WEB_SESSION', 'true');
      await expect(run()).rejects.toThrow(authService.AUTH_OPERATION_DISABLED);
      expect(supabaseAuthCallCount()).toBe(0);
      expect(web.webSessionLogin).not.toHaveBeenCalled();
    },
  );

  it.each(['true', 'false'] as const)(
    'FR-004 password sign-in calls webSessionLogin and not supabase.auth (BFF=%s)',
    async (flag) => {
      vi.stubEnv('VITE_BFF_WEB_SESSION', flag);
      await core.signInWithPassword('a@x.test', 'pw');
      await core.getOrCreateSession('a@x.test', 'pw');
      expect(await core.trySignInSilent('a@x.test', 'pw')).toBe(true);
      const existing = await core.trySignInForExistingUser('a@x.test', 'pw');
      expect(existing).toEqual({ success: true, userId: 'u1' });
      const session = await core.getOrCreateSession('b@x.test', 'pw');
      expect(session).toEqual({ session: null, needsEmailConfirmation: false });
      await authService.signInWithPassword('a@x.test', 'pw');
      expect(web.webSessionLogin).toHaveBeenCalledWith('a@x.test', 'pw');
      expect(authMock.signInWithPassword).not.toHaveBeenCalled();
      expect(supabaseAuthCallCount()).toBe(0);
      expect(JSON.stringify(session)).not.toContain('access_token');
    },
  );

  it.each(['true', 'false'] as const)(
    'FR-004 user reads use the web session and not supabase.auth (BFF=%s)',
    async (flag) => {
      vi.stubEnv('VITE_BFF_WEB_SESSION', flag);
      const user = await authService.getUser();
      const current = await core.getCurrentUser();
      const servicesUser = await servicesAuth.getCurrentUser();
      expect(user?.id).toBe('u1');
      expect(current?.id).toBe('u1');
      expect(servicesUser?.id).toBe('u1');
      expect(web.webSessionStatus).toHaveBeenCalled();
      await expect(authService.getSession()).resolves.toBeNull();
      await expect(servicesAuth.getCurrentSession()).resolves.toBeNull();
      expect(authMock.getUser).not.toHaveBeenCalled();
      expect(authMock.getSession).not.toHaveBeenCalled();
      expect(supabaseAuthCallCount()).toBe(0);
      for (const value of [user, current, servicesUser]) {
        expect(JSON.stringify(value)).not.toContain('access_token');
        expect(JSON.stringify(value)).not.toContain('provider-');
      }
    },
  );

  it('FR-004 recovery goes to requestRecovery and an outage is not a provider call', async () => {
    vi.stubEnv('VITE_BFF_WEB_SESSION', 'false');
    await authService.resetPasswordForEmail('a@x.test');
    expect(web.requestRecovery).toHaveBeenCalledWith('a@x.test');
    expect(authMock.resetPasswordForEmail).not.toHaveBeenCalled();
    web.webSessionLogin.mockRejectedValueOnce(new WebSessionError('unavailable', 503));
    await expect(core.signInWithPassword('a@x.test', 'pw')).rejects.toBeInstanceOf(WebSessionError);
    expect(supabaseAuthCallCount()).toBe(0);
  });

  it('FR-004 signUpUser returns the disabled sign-up error and never calls supabase.auth', async () => {
    vi.stubEnv('VITE_BFF_WEB_SESSION', 'true');
    const { error } = await signUpUser('a@x.test', 'pw', 'A B', {
      schoolName: 'S', countryCode: 'KE', currency: 'KES', schoolType: 'primary',
    } as Parameters<typeof signUpUser>[3]);
    expect(error?.message).toBe(SIGNUP_DISABLED_MESSAGE);
    expect(isBffCeremonyUnavailable(error)).toBe(false);
    expect(supabaseAuthCallCount()).toBe(0);
  });

  it('FR-004 invitation sign-up is refused and sign-in uses webSessionLogin, never supabase.auth', async () => {
    vi.stubEnv('VITE_BFF_WEB_SESSION', 'false');
    const signedUp = await signUpInvitedUser({ email: 'a@x.test' }, 'pw');
    expect(signedUp.userId).toBeNull();
    expect(web.webSessionLogin).not.toHaveBeenCalled();
    await signInInvitedUser('a@x.test', 'pw');
    expect(web.webSessionLogin).toHaveBeenCalledWith('a@x.test', 'pw');
    expect(supabaseAuthCallCount()).toBe(0);
  });

  it('FR-004 re-auth and username sign-in never call supabase.auth', async () => {
    vi.stubEnv('VITE_BFF_WEB_SESSION', 'true');
    const reauth = await performReauth('pw');
    expect(reauth.success).toBe(false);
    expect(authMock.getUser).not.toHaveBeenCalled();
    expect(authMock.signInWithPassword).not.toHaveBeenCalled();
    web.webSessionLogin.mockRejectedValueOnce(new WebSessionError('denied', 401));
    const login = await loginWithUsernameOrEmail('a@x.test', 'pw');
    expect(login.success).toBe(false);
    expect(web.webSessionLogin).toHaveBeenCalledWith('a@x.test', 'pw');
    expect(supabaseAuthCallCount()).toBe(0);
  });

  it('FR-004 with BFF mode off the same ceremonies still do not reach supabase.auth', async () => {
    vi.stubEnv('VITE_BFF_WEB_SESSION', 'false');
    await core.getCurrentUser();
    expect(authMock.getUser).not.toHaveBeenCalled();
    await authService.resetPasswordForEmail('a@x.test');
    expect(authMock.resetPasswordForEmail).not.toHaveBeenCalled();
    expect(web.requestRecovery).toHaveBeenCalled();
    await expect(core.signInWithOAuth('google')).rejects.toThrow(authService.AUTH_OPERATION_DISABLED);
    expect(authMock.signInWithOAuth).not.toHaveBeenCalled();
    await performReauth('pw');
    expect(authMock.getUser).not.toHaveBeenCalled();
    await loginWithUsernameOrEmail('a@x.test', 'pw');
    expect(authMock.signInWithPassword).not.toHaveBeenCalled();
    expect(web.webSessionLogin).toHaveBeenCalled();
    expect(supabaseAuthCallCount()).toBe(0);
  });
});
