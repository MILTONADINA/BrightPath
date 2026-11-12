/**
 * Auth Service
 * Industry-standard abstraction for all Supabase auth operations
 * All pages should use this service instead of direct supabase.auth.* calls
 *
 * FR-005 (ADR-005): in BFF mode no function here touches supabase-js. Identity
 * reads come from the same-origin web session; ceremonies with no BFF route
 * (OAuth, reset, password/user update, signup, code exchange, OTP, resend)
 * throw a typed `BffCeremonyUnavailableError` instead of calling the provider.
 */

import { supabase } from '@/lib/auth/supabase-client';
import { getBffAuthAdapter } from '@/lib/bff/web-session/auth-adapter';
import { getPortalAuthUser, principalAsUser } from '@/lib/bff/web-session/principal-identity';
import { BffCeremonyUnavailableError } from '@/lib/bff/web-session/provider-ceremony';
import { isBffSessionMode } from '@/lib/bff/web-session/session-mode.config';
import type { Provider } from '@supabase/supabase-js';
import { GENERIC_LOGIN_FAILURE } from './primary-auth-errors';

// ========== OAUTH ==========
export type OAuthProvider = 'google' | 'azure' | 'facebook' | 'twitter';

export async function signInWithOAuth(provider: OAuthProvider, redirectTo?: string) {
  if (isBffSessionMode()) throw new BffCeremonyUnavailableError('oauth');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provider as Provider,
    options: {
      redirectTo: redirectTo || `${window.location.origin}/auth/callback`,
    },
  });

  if (error) throw error;
  return data;
}

// ========== PASSWORD RESET ==========
export async function resetPasswordForEmail(email: string, redirectTo?: string) {
  if (isBffSessionMode()) throw new BffCeremonyUnavailableError('password-reset');
  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: redirectTo || `${window.location.origin}/reset-password`,
  });

  if (error) throw error;
  return data;
}

// ========== UPDATE PASSWORD ==========
export async function updatePassword(newPassword: string) {
  if (isBffSessionMode()) throw new BffCeremonyUnavailableError('password-update');
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) throw error;
  return data;
}

// ========== SIGN UP ==========
export interface SignUpData {
  email: string;
  password: string;
  fullName?: string;
  metadata?: Record<string, unknown>;
}

export async function signUp(data: SignUpData) {
  if (isBffSessionMode()) throw new BffCeremonyUnavailableError('signup');
  const { data: authData, error } = await supabase.auth.signUp({
    email: data.email,
    password: data.password,
    options: {
      data: {
        full_name: data.fullName,
        ...data.metadata,
      },
    },
  });

  if (error) throw error;
  return authData;
}

// ========== GET USER ==========
export async function getUser() {
  const { user, error } = await getPortalAuthUser();
  if (error) throw error;
  return user;
}

// ========== GET SESSION ==========
export async function getSession() {
  // BFF mode: the browser holds no provider session by design.
  if (isBffSessionMode()) return null;
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  return session;
}

// ========== SIGN IN WITH PASSWORD ==========
export async function signInWithPassword(email: string, password: string) {
  if (isBffSessionMode()) {
    const result = await getBffAuthAdapter().signIn(email, password);
    if (result.error || !result.principal) throw result.error ?? new Error(GENERIC_LOGIN_FAILURE);
    return { user: principalAsUser(result.principal), session: null };
  }
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw new Error(GENERIC_LOGIN_FAILURE);
    return data;
  } catch {
    throw new Error(GENERIC_LOGIN_FAILURE);
  }
}

// ========== EXCHANGE CODE FOR SESSION (OAuth callback) ==========
export async function exchangeCodeForSession(code: string) {
  if (isBffSessionMode()) throw new BffCeremonyUnavailableError('code-exchange');
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw error;
  return data;
}

// ========== VERIFY OTP ==========
export async function verifyOtp(token: string, type: 'signup' | 'invite' | 'magiclink' | 'recovery' | 'email_change' | 'email', email: string) {
  if (isBffSessionMode()) throw new BffCeremonyUnavailableError('otp');
  const { data, error } = await supabase.auth.verifyOtp({
    token,
    type,
    email,
  });

  if (error) throw error;
  return data;
}

// ========== RESEND VERIFICATION EMAIL ==========
export async function resendVerificationEmail(email: string) {
  if (isBffSessionMode()) throw new BffCeremonyUnavailableError('signup');
  const { data, error } = await supabase.auth.resend({
    type: 'signup',
    email,
  });

  if (error) throw error;
  return data;
}

// ========== UPDATE USER ==========
export async function updateUser(attributes: { password?: string; email?: string; data?: Record<string, unknown> }) {
  if (isBffSessionMode()) throw new BffCeremonyUnavailableError('password-update');
  const { data, error } = await supabase.auth.updateUser(attributes);
  if (error) throw error;
  return data;
}
