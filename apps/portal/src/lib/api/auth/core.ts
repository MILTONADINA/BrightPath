/**
 * Auth API - User Functions, OAuth, Signup & Tenant Setup
 */

import { supabase } from '@/integrations/supabase/client';
import { backendApi } from '../backendApi';
import { prodConsole } from "@/lib/production-logger";

// ============================================================================
// TYPES
// ============================================================================

export interface SignupFormData { firstName: string; lastName: string; email: string; password: string; schoolName?: string; schoolType?: string; country?: string; }
export interface SignupResult { user: { id: string } | null; id: string; needsEmailConfirmation: boolean; }

// ============================================================================
// USER FUNCTIONS
// ============================================================================

export async function getCurrentUser() {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error; return user;
}

export async function fetchUserProfile(_userId: string) {
    try { const { data } = await backendApi.get('/users/me/profile'); return data; } catch (error) { prodConsole.error('Error fetching user profile:', error); return null; }
}

// ============================================================================
// OAUTH FUNCTIONS
// ============================================================================

export async function signInWithOAuth(provider: 'google' | 'azure' | 'facebook' | 'twitter'): Promise<void> {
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
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName, first_name: firstName, last_name: lastName, setup_type: setupType, school_name: schoolName, school_type: schoolType, country: country } } });
    if (error) throw error;
    return { user: data.user, id: data.user?.id || '', needsEmailConfirmation: !data.session };
}

export async function getOrCreateSession(email: string, password: string): Promise<{ session: unknown; needsEmailConfirmation: boolean }> {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { if (error.message.includes('Email not confirmed')) return { session: null, needsEmailConfirmation: true }; throw error; }
    return { session: data.session, needsEmailConfirmation: false };
}

export async function signInWithPassword(email: string, password: string): Promise<{ user: { id: string } | null }> {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error; return { user: data.user };
}

// ============================================================================
// TENANT SETUP FUNCTIONS
// ============================================================================

export async function initializeStandaloneTenant(schoolName: string, countryCode: string, currency: string, schoolType: string, fullName: string, email: string): Promise<void> {
    await backendApi.post('/onboarding/init-standalone', { schoolName, countryCode, currency, schoolType, fullName, email });
}

export async function initializeGroupTenant(organizationName: string, countryCode: string, currency: string, fullName: string, email: string): Promise<void> {
    await backendApi.post('/onboarding/init-group', { organizationName, countryCode, currency, fullName, email });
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
    try { const { error } = await supabase.auth.signInWithPassword({ email, password }); return !error; } catch { return false; }
}

export async function trySignInForExistingUser(email: string, password: string): Promise<{ success: boolean; userId: string | null }> {
    try { const { data, error } = await supabase.auth.signInWithPassword({ email, password }); if (error) return { success: false, userId: null }; return { success: true, userId: data.user?.id || null }; } catch { return { success: false, userId: null }; }
}
