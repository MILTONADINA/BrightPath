/**
 * Authentication API Service
 * 
 * Handles auth operations for signup flows using Supabase Auth for session
 * and NestJS backend for data/logic
 */

import { supabase } from '@/integrations/supabase/client';
import { backendApi } from './backendApi';
import { prodConsole } from "@/lib/production-logger";

// ============================================================================
// TYPES
// ============================================================================

export interface SignupFormData {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    schoolName?: string;
    schoolType?: string;
    country?: string;
}

export interface SignupResult {
    user: { id: string } | null;
    id: string;
    needsEmailConfirmation: boolean;
}

// ============================================================================
// USER FUNCTIONS
// ============================================================================

// Get current authenticated user (Wraps Supabase client)
export async function getCurrentUser() {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error;
    return user;
}

/**
 * Fetch user profile from backend
 * Uses /users/me/profile which supports lazy profile creation
 */
export async function fetchUserProfile(_userId: string) {
    try {
        // Use /users/me/profile endpoint which has lazy profile creation
        // The userId param is kept for API compatibility but backend uses JWT
        const { data } = await backendApi.get('/users/me/profile');
        // Adapt backend response to expected profile format if needed
        return data; 
    } catch (error) {
        prodConsole.error('Error fetching user profile:', error);
        return null;
    }
}

// ============================================================================
// OAUTH FUNCTIONS
// ============================================================================

// Sign in with OAuth provider (Direct Supabase)
export async function signInWithOAuth(
    provider: 'google' | 'azure' | 'facebook' | 'twitter'
): Promise<void> {
    const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
            redirectTo: `${window.location.origin}/auth/callback`,
        },
    });

    if (error) throw error;
}

// Get user profile for OAuth callback
export async function getProfileForOAuthCallback(userId: string) {
    return fetchUserProfile(userId);
}

// Get user roles for OAuth callback
export async function getUserRolesForOAuthCallback(userId: string, _tenantId: string) {
    // Backend endpoint for roles
    const { data } = await backendApi.get(`/users/${userId}/roles`);
    return data;
}

// ============================================================================
// SIGNUP FUNCTIONS
// ============================================================================

// Sign up with email/password (Supabase Auth)
export async function signUpWithEmail(
    email: string,
    password: string,
    fullName: string,
    firstName: string,
    lastName: string,
    setupType: 'standalone' | 'group' | null,
    schoolName?: string,
    schoolType?: string,
    country?: string
): Promise<SignupResult> {
    const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
            data: {
                full_name: fullName,
                first_name: firstName,
                last_name: lastName,
                setup_type: setupType,
                school_name: schoolName,
                school_type: schoolType,
                country: country, // Store in metadata for triggers
            },
        },
    });

    if (error) throw error;

    return {
        user: data.user,
        id: data.user?.id || '',
        needsEmailConfirmation: !data.session, // If no session, confirmation likely required
    };
}

// Get or create session after signup
export async function getOrCreateSession(
    email: string,
    password: string
): Promise<{ session: unknown; needsEmailConfirmation: boolean }> {
    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
    });

    if (error) {
        if (error.message.includes('Email not confirmed')) {
            return { session: null, needsEmailConfirmation: true };
        }
        throw error;
    }

    return { session: data.session, needsEmailConfirmation: false };
}

// Sign in with password (for existing users)
export async function signInWithPassword(
    email: string,
    password: string
): Promise<{ user: { id: string } | null }> {
    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
    });

    if (error) throw error;
    return { user: data.user };
}

// ============================================================================
// TENANT SETUP FUNCTIONS
// ============================================================================

// Initialize standalone tenant
export async function initializeStandaloneTenant(
    schoolName: string,
    countryCode: string,
    currency: string,
    schoolType: string,
    fullName: string,
    email: string
): Promise<void> {
    // Migrate from supabase.functions.invoke to backend endpoint
    await backendApi.post('/onboarding/init-standalone', {
        schoolName,
        countryCode,
        currency,
        schoolType,
        fullName,
        email,
    });
}

// Initialize group tenant
export async function initializeGroupTenant(
    organizationName: string,
    countryCode: string,
    currency: string,
    fullName: string,
    email: string
): Promise<void> {
    await backendApi.post('/onboarding/init-group', {
        organizationName,
        countryCode,
        currency,
        fullName,
        email,
    });
}

interface ProfileWithTenant {
    tenant_id?: string;
    [key: string]: unknown;
}

// Verify profile setup with retry
export async function verifyProfileSetup(
    userId: string,
    requireSchoolId: boolean = false,
    maxRetries: number = 25,
    retryDelay: number = 200
): Promise<boolean> {
    let retries = 0;

    while (retries < maxRetries) {
        const profile = await fetchUserProfile(userId) as ProfileWithTenant | null;

        if (profile) {
            // Check if essential fields are ready
            if (!requireSchoolId || profile.tenant_id) {
                return true;
            }
        }

        await new Promise(resolve => setTimeout(resolve, retryDelay));
        retries++;
    }

    return false;
}

// Final profile verification
export async function verifyFinalProfileSetup(userId: string): Promise<boolean> {
    return verifyProfileSetup(userId, true, 20, 500);
}

// Try to sign in silently (returns false on error instead of throwing)
export async function trySignInSilent(
    email: string,
    password: string
): Promise<boolean> {
    try {
        const { error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });
        return !error;
    } catch {
        return false;
    }
}

// For existing user: try to sign in and return data
export async function trySignInForExistingUser(
    email: string,
    password: string
): Promise<{ success: boolean; userId: string | null }> {
    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });
        
        if (error) return { success: false, userId: null };
        return { success: true, userId: data.user?.id || null };
    } catch {
        return { success: false, userId: null };
    }
}

// ============================================================================
// INVITATION FUNCTIONS
// ============================================================================

export interface UserInvitation {
    id: string;
    tenant_id: string;
    invited_by: string;
    username: string;
    display_name: string;
    email: string | null;
    phone: string | null;
    role: string;
    department_id: string | null;
    class_id: string | null;
    status: string;
    invitation_token: string;
    expires_at: string;
    accepted_at: string | null;
    created_at: string;
    tenant_note: string | null;
}

// Fetch invitation by token
export async function fetchInvitationByToken(token: string): Promise<UserInvitation | null> {
    try {
        const { data } = await backendApi.get(`/invitations/${token}`);
        return data;
    } catch (_e) {
        // Handle not found
        return null;
    }
}

// Sign up for invitation
export async function signUpForInvitation(
    email: string,
    password: string,
    displayName: string,
    username: string
): Promise<{ userId: string } | null> {
    const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
            data: {
                full_name: displayName,
                username: username,
            },
        },
    });

    if (error) throw error;
    return data.user ? { userId: data.user.id } : null;
}

// Accept invitation via Backend
export async function acceptInvitation(
    invitationToken: string,
    userId: string
): Promise<boolean> {
    // Replace RPC with backend calls
    // RPC was: accept_invitation(token, user_id)
    await backendApi.post('/invitations/accept', {
        token: invitationToken,
        userId
    });
    return true;
}

// ============================================================================
// RE-EXPORTS FROM TENANT.TS FOR BACKWARD COMPATIBILITY
// ============================================================================

// These functions are actually in tenant.ts but are imported from auth.ts in some files
export { fetchPlanDefinitions, upgradePlan } from './tenant';

// ============================================================================
// EMAIL WHITELIST FUNCTIONS
// ============================================================================

export interface EmailWhitelistEntry {
    id: string;
    tenant_id: string;
    email: string;
    user_type: 'student' | 'parent' | 'staff';
    status: 'pending' | 'approved' | 'rejected';
    created_at: string;
}

export async function fetchEmailWhitelist(tenantId: string): Promise<EmailWhitelistEntry[]> {
    try {
        const { data } = await backendApi.get(`/tenants/${tenantId}/email-whitelist`);
        return data || [];
    } catch {
        return [];
    }
}

export async function addEmailToWhitelist(entry: {
    tenant_id: string;
    email: string;
    user_type: 'student' | 'parent' | 'staff';
}): Promise<EmailWhitelistEntry> {
    const { data } = await backendApi.post(`/tenants/${entry.tenant_id}/email-whitelist`, entry);
    return data;
}

export async function deleteEmailFromWhitelist(id: string): Promise<void> {
    await backendApi.delete(`/email-whitelist/${id}`);
}
