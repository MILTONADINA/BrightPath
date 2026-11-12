/**
 * Auth Service: the transitional (non-production legacy mode) wrapper around
 * provider Auth. Feature 42 FR-002: in BFF or auth-unavailable mode every
 * function here refuses before touching the provider; browser sign-in,
 * refresh and logout go through lib/web-session instead. OAuth is off in
 * every mode (OWNER-IDENTITY-001).
 */

import { supabase } from '@/lib/auth/supabase-client';
import { GENERIC_LOGIN_FAILURE } from './primary-auth-errors';
import { OAuthDisabledError } from './oauthProviders';
import { isProviderAuthForbidden } from '@/lib/web-session/session-mode';

/** Thrown when a provider Auth call is attempted outside the legacy mode. */
export class ProviderAuthForbiddenError extends Error {
  constructor() {
    super('Sign-in is not available for this portal right now.');
    this.name = 'ProviderAuthForbiddenError';
  }
}

function assertLegacyProviderAuth(): void {
  if (isProviderAuthForbidden()) throw new ProviderAuthForbiddenError();
}

// ========== OAUTH ==========
export type OAuthProvider = 'google' | 'azure' | 'facebook' | 'twitter';

/** OAuth is off (OWNER-IDENTITY-001); kept only so old imports fail closed. */
export async function signInWithOAuth(provider: OAuthProvider, redirectTo?: string): Promise<never> {
  void provider;
  void redirectTo;
  throw new OAuthDisabledError();
}

// ========== PASSWORD RESET ==========
export async function resetPasswordForEmail(email: string, redirectTo?: string) {
  assertLegacyProviderAuth();
  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: redirectTo || `${window.location.origin}/reset-password`,
  });

  if (error) throw error;
  return data;
}

// ========== UPDATE PASSWORD ==========
export async function updatePassword(newPassword: string) {
  assertLegacyProviderAuth();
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
  assertLegacyProviderAuth();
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
  assertLegacyProviderAuth();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  return user;
}

// ========== GET SESSION ==========
export async function getSession() {
  assertLegacyProviderAuth();
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  return session;
}

// ========== SIGN IN WITH PASSWORD ==========
export async function signInWithPassword(email: string, password: string) {
  assertLegacyProviderAuth();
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
  assertLegacyProviderAuth();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw error;
  return data;
}

// ========== VERIFY OTP ==========
export async function verifyOtp(token: string, type: 'signup' | 'invite' | 'magiclink' | 'recovery' | 'email_change' | 'email', email: string) {
  assertLegacyProviderAuth();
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
  assertLegacyProviderAuth();
  const { data, error } = await supabase.auth.resend({
    type: 'signup',
    email,
  });

  if (error) throw error;
  return data;
}

// ========== UPDATE USER ==========
export async function updateUser(attributes: {
  assertLegacyProviderAuth(); password?: string; email?: string; data?: Record<string, unknown> }) {
  const { data, error } = await supabase.auth.updateUser(attributes);
  if (error) throw error;
  return data;
}
