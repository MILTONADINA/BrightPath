/**
 * Auth Service
 * Industry-standard abstraction for all Supabase auth operations
 * All pages should use this service instead of direct supabase.auth.* calls
 */

import { supabase } from '@/lib/auth/supabase-client';
import type { Provider } from '@supabase/supabase-js';
import { GENERIC_LOGIN_FAILURE } from './primary-auth-errors';
// FR-004: every ceremony here is denied in BFF mode before supabase.auth.
import { assertBrowserAuthCeremonyAllowed } from '@/lib/bff/bff-ceremony-guard';

// ========== OAUTH ==========
export type OAuthProvider = 'google' | 'azure' | 'facebook' | 'twitter';

export async function signInWithOAuth(provider: OAuthProvider, redirectTo?: string) {
  assertBrowserAuthCeremonyAllowed('social-oauth');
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
  assertBrowserAuthCeremonyAllowed('password-reset-request');
  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: redirectTo || `${window.location.origin}/reset-password`,
  });

  if (error) throw error;
  return data;
}

// ========== UPDATE PASSWORD ==========
export async function updatePassword(newPassword: string) {
  assertBrowserAuthCeremonyAllowed('password-update');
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
  assertBrowserAuthCeremonyAllowed('sign-up');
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
  assertBrowserAuthCeremonyAllowed('user-read');
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  return user;
}

// ========== GET SESSION ==========
export async function getSession() {
  assertBrowserAuthCeremonyAllowed('session-read');
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  return session;
}

// ========== SIGN IN WITH PASSWORD ==========
export async function signInWithPassword(email: string, password: string) {
  assertBrowserAuthCeremonyAllowed('password-sign-in');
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
  assertBrowserAuthCeremonyAllowed('code-exchange');
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw error;
  return data;
}

// ========== VERIFY OTP ==========
export async function verifyOtp(token: string, type: 'signup' | 'invite' | 'magiclink' | 'recovery' | 'email_change' | 'email', email: string) {
  assertBrowserAuthCeremonyAllowed('otp-verify');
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
  assertBrowserAuthCeremonyAllowed('otp-resend');
  const { data, error } = await supabase.auth.resend({
    type: 'signup',
    email,
  });

  if (error) throw error;
  return data;
}

// ========== UPDATE USER ==========
export async function updateUser(attributes: { password?: string; email?: string; data?: Record<string, unknown> }) {
  assertBrowserAuthCeremonyAllowed('password-update');
  const { data, error } = await supabase.auth.updateUser(attributes);
  if (error) throw error;
  return data;
}
