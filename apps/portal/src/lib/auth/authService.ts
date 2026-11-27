/**
 * Auth Service — FR-011 (ADR-005).
 *
 * Every credential operation is mediated by the NestJS BFF through the
 * web-session client; the browser holds no provider session or token. The
 * exported names are kept for existing callers, but:
 *  - OAuth, code exchange and OTP verification are off in release 1 (O-05-1)
 *  - self-service sign-up and verification resend are off (OWNER-IDENTITY-001)
 *  - provider-side profile/metadata/password writes from the browser are off
 *    (no NestJS route is specified for them; recovery uses a link token)
 * Each disabled operation throws one generic error with no success path.
 */
import type { User, Session } from '@supabase/supabase-js';
import { GENERIC_LOGIN_FAILURE } from './primary-auth-errors';
import {
  currentWebSessionPrincipal,
  requestRecovery,
  webSessionLogin,
  webSessionStatus,
  WebSessionError,
} from '@/lib/api/auth/web-session';
import { principalToUser } from '@/contexts/web-session-user';

export const AUTH_OPERATION_DISABLED = 'This option is not available.';

function disabled(): never {
  throw new Error(AUTH_OPERATION_DISABLED);
}

// ========== OAUTH (disabled, O-05-1) ==========
export type OAuthProvider = 'google' | 'azure' | 'facebook' | 'twitter';

export async function signInWithOAuth(_provider: OAuthProvider, _redirectTo?: string): Promise<never> {
  return disabled();
}

// ========== PASSWORD RESET (identity-opaque recovery request) ==========
export async function resetPasswordForEmail(email: string, _redirectTo?: string): Promise<void> {
  // The link target is server-derived; the client never chooses a redirect.
  await requestRecovery(email);
}

// ========== UPDATE PASSWORD (only via a recovery/setup link) ==========
export async function updatePassword(_newPassword: string): Promise<never> {
  return disabled();
}

// ========== SIGN UP (disabled, OWNER-IDENTITY-001) ==========
export interface SignUpData {
  email: string;
  password: string;
  fullName?: string;
  metadata?: Record<string, unknown>;
}

export async function signUp(_data: SignUpData): Promise<never> {
  return disabled();
}

// ========== GET USER (from the BFF principal) ==========
export async function getUser(): Promise<User | null> {
  const principal = currentWebSessionPrincipal() ?? (await webSessionStatus());
  return principal ? principalToUser(principal) : null;
}

// ========== GET SESSION (never a provider session in the browser) ==========
export async function getSession(): Promise<Session | null> {
  return null;
}

// ========== SIGN IN WITH PASSWORD (BFF) ==========
export async function signInWithPassword(email: string, password: string) {
  try {
    const principal = await webSessionLogin(email, password);
    return { user: principalToUser(principal), session: null };
  } catch (error) {
    if (error instanceof WebSessionError && error.failure === 'unavailable') throw error;
    throw new Error(GENERIC_LOGIN_FAILURE);
  }
}

// ========== EXCHANGE CODE FOR SESSION (OAuth callback, disabled) ==========
export async function exchangeCodeForSession(_code: string): Promise<never> {
  return disabled();
}

// ========== VERIFY OTP (disabled) ==========
export async function verifyOtp(
  _token: string,
  _type: 'signup' | 'invite' | 'magiclink' | 'recovery' | 'email_change' | 'email',
  _email: string,
): Promise<never> {
  return disabled();
}

// ========== RESEND VERIFICATION EMAIL (disabled) ==========
export async function resendVerificationEmail(_email: string): Promise<never> {
  return disabled();
}

// ========== UPDATE USER (disabled: no browser-side provider writes) ==========
export async function updateUser(_attributes: {
  password?: string;
  email?: string;
  data?: Record<string, unknown>;
}): Promise<never> {
  return disabled();
}
