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
import { signUpUser } from '@/contexts/auth-helpers';

function supabaseAuthCallCount(): number {
  return Object.values(authMock).reduce((n, fn) => n + fn.mock.calls.length, 0);
}

async function expectCoarseDeny(run: () => Promise<unknown>): Promise<void> {
  let caught: unknown;
  try {
    await run();
  } catch (error) {
    caught = error;
  }
  expect(isBffCeremonyUnavailable(caught)).toBe(true);
  expect((caught as BffCeremonyUnavailableError).code).toBe(BFF_CEREMONY_UNAVAILABLE);
  expect((caught as Error).message).toBe(BFF_CEREMONY_NEUTRAL_MESSAGE);
}

/** Each entry is one guarded ceremony that must throw the coarse code in BFF mode. */
const throwingCeremonies: Array<[string, () => Promise<unknown>]> = [
  ['core.getCurrentUser', () => core.getCurrentUser()],
  ['core.signInWithOAuth', () => core.signInWithOAuth('google')],
  ['core.signUpWithEmail', () => core.signUpWithEmail('a@x.test', 'pw', 'A B', 'A', 'B', null)],
  ['core.getOrCreateSession', () => core.getOrCreateSession('a@x.test', 'pw')],
  ['core.signInWithPassword', () => core.signInWithPassword('a@x.test', 'pw')],
  ['core.trySignInSilent', () => core.trySignInSilent('a@x.test', 'pw')],
  ['core.trySignInForExistingUser', () => core.trySignInForExistingUser('a@x.test', 'pw')],
  ['authService.signInWithOAuth', () => authService.signInWithOAuth('google')],
  ['authService.resetPasswordForEmail', () => authService.resetPasswordForEmail('a@x.test')],
  ['authService.updatePassword', () => authService.updatePassword('new-password-123')],
  ['authService.signUp', () => authService.signUp({ email: 'a@x.test', password: 'pw' })],
  ['authService.getUser', () => authService.getUser()],
  ['authService.getSession', () => authService.getSession()],
  ['authService.signInWithPassword', () => authService.signInWithPassword('a@x.test', 'pw')],
  ['authService.exchangeCodeForSession', () => authService.exchangeCodeForSession('code')],
  ['authService.verifyOtp', () => authService.verifyOtp('123456', 'email', 'a@x.test')],
  ['authService.resendVerificationEmail', () => authService.resendVerificationEmail('a@x.test')],
  ['authService.updateUser', () => authService.updateUser({ password: 'x' })],
  ['servicesAuth.getCurrentUser', () => servicesAuth.getCurrentUser()],
  ['invitation.signUpInvitedUser', () =>
    signUpInvitedUser({ email: 'a@x.test', display_name: 'A', username: 'a' }, 'pw')],
  ['invitation.signInInvitedUser', () => signInInvitedUser('a@x.test', 'pw')],
];

describe('FR-004 browser Auth ceremony guard', () => {
  beforeEach(() => {
    for (const fn of Object.values(authMock)) fn.mockClear();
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

  it.each(throwingCeremonies)(
    'FR-004 in BFF mode %s throws the coarse code and never calls supabase.auth',
    async (_name, run) => {
      vi.stubEnv('VITE_BFF_WEB_SESSION', 'true');
      await expectCoarseDeny(run);
      expect(supabaseAuthCallCount()).toBe(0);
    },
  );

  it('FR-004 in BFF mode signUpUser returns the coarse error and never calls supabase.auth', async () => {
    vi.stubEnv('VITE_BFF_WEB_SESSION', 'true');
    const { error } = await signUpUser('a@x.test', 'pw', 'A B', {
      schoolName: 'S', countryCode: 'KE', currency: 'KES', schoolType: 'primary',
    } as Parameters<typeof signUpUser>[3]);
    expect(isBffCeremonyUnavailable(error)).toBe(true);
    expect(supabaseAuthCallCount()).toBe(0);
  });

  it('FR-004 in BFF mode re-auth and username sign-in fail with the neutral message and never call supabase.auth', async () => {
    vi.stubEnv('VITE_BFF_WEB_SESSION', 'true');
    const reauth = await performReauth('pw');
    expect(reauth.success).toBe(false);
    expect(reauth.error).toBe(BFF_CEREMONY_NEUTRAL_MESSAGE);
    const login = await loginWithUsernameOrEmail('a@x.test', 'pw');
    expect(login.success).toBe(false);
    expect(login.error).toBe(BFF_CEREMONY_NEUTRAL_MESSAGE);
    expect(supabaseAuthCallCount()).toBe(0);
  });

  it('FR-004 with BFF mode off the guarded ceremonies reach supabase.auth as before', async () => {
    vi.stubEnv('VITE_BFF_WEB_SESSION', 'false');
    await core.getCurrentUser();
    expect(authMock.getUser).toHaveBeenCalledTimes(1);
    await authService.resetPasswordForEmail('a@x.test');
    expect(authMock.resetPasswordForEmail).toHaveBeenCalledTimes(1);
    await core.signInWithOAuth('google');
    expect(authMock.signInWithOAuth).toHaveBeenCalledTimes(1);
    await performReauth('pw');
    expect(authMock.getUser).toHaveBeenCalledTimes(2);
    await loginWithUsernameOrEmail('a@x.test', 'pw');
    expect(authMock.signInWithPassword).toHaveBeenCalledTimes(1);
  });
});
