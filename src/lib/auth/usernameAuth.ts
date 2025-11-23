/**
 * Username Authentication Service
 * Phase 1: Username + Temp Password + Dual Login Support
 */

import { supabase } from "@/integrations/supabase/client";

export interface UsernameValidation {
  valid: boolean;
  error?: string;
  canonical?: string;
}

export interface UserIdentity {
  id: string;
  user_id: string;
  username: string;
  canonical_username: string;
  display_name: string | null;
  has_custom_password: boolean;
  last_reauth_at: string | null;
  username_set_at: string;
  created_at: string;
  updated_at: string;
}

/**
 * Validate username format and availability
 */
export async function validateUsername(username: string): Promise<UsernameValidation> {
  try {
    const { data, error } = await supabase
      .rpc('validate_username', { p_username: username }) as { data: UsernameValidation | null; error: any };

    if (error) throw error;
    return data as UsernameValidation;
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Username validation error:', error);
    const message = error instanceof Error ? error.message : 'Failed to validate username';
    return {
      valid: false,
      error: message
    };
  }
}

/**
 * Check if username exists
 */
export async function usernameExists(username: string): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .rpc('username_exists', { p_username: username }) as { data: boolean | null; error: any };

    if (error) throw error;
    return data as boolean;
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Username check error:', error);
    return false;
  }
}

/**
 * Get user identity by user ID
 */
export async function getUserIdentity(userId: string): Promise<UserIdentity | null> {
  try {
    const { data, error } = await supabase
      .from('username_identities')
      .select('id, user_id, canonical_username, display_username, created_at, updated_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;
    return data as UserIdentity | null;
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Get user identity error:', error);
    return null;
  }
}

/**
 * Get user identity by username (canonical lookup)
 */
export async function getUserIdentityByUsername(username: string): Promise<UserIdentity | null> {
  try {
    const { data, error } = await (supabase as Record<string, unknown>)
      .from('username_identities')
      .select('id, user_id, canonical_username, display_username, created_at, updated_at')
      .eq('canonical_username', username.toLowerCase())
      .maybeSingle();

    if (error) throw error;
    return data as UserIdentity | null;
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Get user identity by username error:', error);
    return null;
  }
}

/**
 * Create or update username for existing user
 */
export async function setUsername(userId: string, username: string, displayName?: string): Promise<{ success: boolean; error?: string }> {
  try {
    // Validate first
    const validation = await validateUsername(username);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    const { error } = await (supabase as Record<string, unknown>)
      .from('username_identities')
      .upsert({
        user_id: userId,
        username,
        canonical_username: username.toLowerCase(),
        display_name: displayName || username,
        username_set_at: new Date().toISOString()
      });

    if (error) throw error;
    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Set username error:', error);
    const message = error instanceof Error ? error.message : 'Failed to set username';
    return {
      success: false,
      error: message
    };
  }
}

/**
 * Update last re-auth timestamp
 */
export async function updateLastReauth(userId: string): Promise<void> {
  try {
    await (supabase as Record<string, unknown>)
      .from('username_identities')
      .update({ last_reauth_at: new Date().toISOString() })
      .eq('user_id', userId);
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Update reauth error:', error);
  }
}

/**
 * Check if re-auth is required (15 min threshold)
 */
export async function isReauthRequired(userId: string): Promise<boolean> {
  try {
    const identity = await getUserIdentity(userId);
    if (!identity || !identity.last_reauth_at) return true;

    const lastReauth = new Date(identity.last_reauth_at);
    const now = new Date();
    const diffMinutes = (now.getTime() - lastReauth.getTime()) / (1000 * 60);

    return diffMinutes > 15;
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Check reauth required error:', error);
    return true; // Fail safe: require reauth on error
  }
}

/**
 * Login with username or email
 * Supports dual login: username OR email
 */
export async function loginWithUsernameOrEmail(
  identifier: string,
  password: string
): Promise<{ success: boolean; error?: string; requiresPasswordChange?: boolean }> {
  try {
    // Check if identifier is an email (contains @) or username
    const isEmail = identifier.includes('@');

    let email = identifier;

    // If username, look up the associated email from profiles
    if (!isEmail) {
      const identity = await getUserIdentityByUsername(identifier);
      if (!identity) {
        return { success: false, error: 'Invalid username or password' };
      }

      // Get email from profiles
      const { data: profile } = await supabase
        .from('profiles')
        .select('email')
        .eq('id', identity.user_id)
        .single();

      if (!profile?.email) {
        return { success: false, error: 'Account not properly configured' };
      }

      email = profile.email;
    }

    // Attempt login with email
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data.user) {
      return { success: false, error: 'Login failed' };
    }

    // Update last reauth
    await updateLastReauth(data.user.id);

    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Login error:', error);
    return {
      success: false,
      error: (error instanceof Error ? error.message : String(error)) || 'Login failed'
    };
  }
}
