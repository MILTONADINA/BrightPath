/**
 * Auth API - User Functions, OAuth, Signup & Tenant Setup
 */

import { supabase } from '@/lib/auth/supabase-client';
import { backendApi } from '../backendApi';
import { GENERIC_LOGIN_FAILURE } from '../../auth/primary-auth-errors';
// Feature 42 FR-002: every provider-Auth helper here refuses outside legacy mode.
import { assertLegacyProviderAuth, isLegacyProviderAuthAllowed } from '@/lib/web-session/provider-auth-gate';
// FR-004: every provider ceremony below is denied in BFF mode before supabase.auth.
import { assertBrowserAuthCeremonyAllowed } from '@/lib/bff/bff-ceremony-guard';

// ============================================================================
// TYPES
// ============================================================================

export interface SignupFormData { firstName: string; lastName: string; email: string; password: string; schoolName?: string; schoolType?: string; country?: string; }
export interface SignupResult { user: { id: string } | null; id: string; needsEmailConfirmation: boolean; }

// ============================================================================
// USER FUNCTIONS
// ============================================================================

export async function getCurrentUser() {
    assertLegacyProviderAuth();
    assertBrowserAuthCeremonyAllowed('user-read');
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error; return user;
}

export async function fetchUserProfile(_userId: string) {
    // INV-TRUTH-001: a rejected profile read is not "no profile". Propagate it
    // so OAuth and onboarding callers cannot route an existing user to signup.
    const { data } = await backendApi.get('/users/me/profile');
    return data;
}

// ============================================================================
// OAUTH FUNCTIONS
// ============================================================================

export async function signInWithOAuth(provider: 'google' | 'azure' | 'facebook' | 'twitter'): Promise<void> {
    assertLegacyProviderAuth();
    assertBrowserAuthCeremonyAllowed('social-oauth');
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: `${window.location.origin}/auth/callback` } });
    if (error) throw error;
}

export async function getProfileForOAuthCallback(userId: string) { return fetchUserProfile(userId); }

export async function getUserRolesForOAuthCallback(_userId: string, _tenantId: string) {
    // The OAuth session is already established, so the user's own roles come from
    // GET /auth/roles ({ roles: string[] }). The legacy /users/:id/roles route
    // never existed. Normalize to the [{ role }] shape the callback consumer reads.
    const { data } = await backendApi.get<{ roles: string[] }>(`/auth/roles`);
    return (data?.roles ?? []).map((role) => ({ role }));
}

// ============================================================================
// SIGNUP FUNCTIONS
// ============================================================================

export async function signUpWithEmail(email: string, password: string, fullName: string, firstName: string, lastName: string, setupType: 'standalone' | 'group' | null, schoolName?: string, schoolType?: string, country?: string): Promise<SignupResult> {
    assertLegacyProviderAuth();
    assertBrowserAuthCeremonyAllowed('sign-up');
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName, first_name: firstName, last_name: lastName, setup_type: setupType, school_name: schoolName, school_type: schoolType, country: country } } });
    if (error) throw error;
    return { user: data.user, id: data.user?.id || '', needsEmailConfirmation: !data.session };
}

export async function getOrCreateSession(email: string, password: string): Promise<{ session: unknown; needsEmailConfirmation: boolean }> {
    assertLegacyProviderAuth();
    assertBrowserAuthCeremonyAllowed('password-sign-in');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { if (error.message.includes('Email not confirmed')) return { session: null, needsEmailConfirmation: true }; throw error; }
    return { session: data.session, needsEmailConfirmation: false };
}

export async function signInWithPassword(email: string, password: string): Promise<{ user: { id: string } | null }> {
    assertBrowserAuthCeremonyAllowed('password-sign-in');
    try {
        assertLegacyProviderAuth();
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw new Error(GENERIC_LOGIN_FAILURE);
        return { user: data.user };
    } catch {
        throw new Error(GENERIC_LOGIN_FAILURE);
    }
}

// ============================================================================
// TENANT SETUP FUNCTIONS
// ============================================================================

// DEAD/SUPERSEDED: these two helpers posted to /onboarding/init-standalone and
// /onboarding/init-group, which never existed on the backend. The live signup
// flow (useSchoolAdminSignup → useSetup → setupService in lib/api/setup.ts)
// creates tenants via POST /organization/initialize. These wrappers have no
// importers in app code; they throw if ever called so a regression is loud
// rather than a silent 404. Use setupService.initializeTenant /
// initializeGroupTenant instead.
export async function initializeStandaloneTenant(_schoolName: string, _countryCode: string, _currency: string, _schoolType: string, _fullName: string, _email: string): Promise<void> {
    throw new Error('initializeStandaloneTenant is deprecated — use setupService.initializeTenant (POST /organization/initialize)');
}

export async function initializeGroupTenant(_organizationName: string, _countryCode: string, _currency: string, _fullName: string, _email: string): Promise<void> {
    throw new Error('initializeGroupTenant is deprecated — use setupService.initializeGroupTenant (POST /organization/initialize)');
}

interface ProfileWithTenant { tenant_id?: string; [key: string]: unknown; }

export async function verifyProfileSetup(userId: string, requireSchoolId: boolean = false, maxRetries: number = 25, retryDelay: number = 200): Promise<boolean> {
    let retries = 0;
    while (retries < maxRetries) {
        const profile = await fetchUserProfile(userId) as ProfileWithTenant | null;
        if (profile) { if (!requireSchoolId || profile.tenant_id) return true; }
        await new Promise(resolve => setTimeout(resolve, retryDelay)); retries++;
    }
    return false;
}

export async function verifyFinalProfileSetup(userId: string): Promise<boolean> { return verifyProfileSetup(userId, true, 20, 500); }

export async function trySignInSilent(email: string, password: string): Promise<boolean> {
    if (!isLegacyProviderAuthAllowed()) return false;
    assertBrowserAuthCeremonyAllowed('password-sign-in');
    try { const { error } = await supabase.auth.signInWithPassword({ email, password }); return !error; } catch { return false; }
}

export async function trySignInForExistingUser(email: string, password: string): Promise<{ success: boolean; userId: string | null }> {
    if (!isLegacyProviderAuthAllowed()) return { success: false, userId: null };
    assertBrowserAuthCeremonyAllowed('password-sign-in');
    try { const { data, error } = await supabase.auth.signInWithPassword({ email, password }); if (error) return { success: false, userId: null }; return { success: true, userId: data.user?.id || null }; } catch { return { success: false, userId: null }; }
}
