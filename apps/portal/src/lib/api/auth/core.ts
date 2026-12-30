/**
 * Auth API - user reads, sign-in wrappers and tenant-setup helpers.
 *
 * FR-002 / FR-009 / FR-016 (ADR-005, INV-SEC-015): the browser never calls the
 * identity provider. Password sign-in goes through the NestJS BFF
 * (`webSessionLogin`); the signed-in user is read from the BFF principal.
 *  - OAuth is off in release 1 (O-05-1): `signInWithOAuth` has no success path.
 *  - Self-service sign-up is off (OWNER-IDENTITY-001): `signUpWithEmail` and
 *    the sign-up session helper have no success path.
 * Every disabled operation throws the one generic AUTH_OPERATION_DISABLED error.
 */

import type { User } from '@supabase/supabase-js';
import { backendApi } from '../backendApi';
import { readUserData, type UserDataReadOptions } from '@/lib/auth/user-data-reads';
import { profileOrNoProfile } from '@/lib/auth/no-profile';
import { GENERIC_LOGIN_FAILURE } from '../../auth/primary-auth-errors';
import { AUTH_OPERATION_DISABLED } from '../../auth/authService';
import {
    currentWebSessionPrincipal,
    webSessionLogin,
    webSessionStatus,
    WebSessionError,
} from './web-session';
import { principalToUser, rememberSignInEmail } from '@/contexts/web-session-user';

// ============================================================================
// TYPES
// ============================================================================

export interface SignupFormData { firstName: string; lastName: string; email: string; password: string; schoolName?: string; schoolType?: string; country?: string; }
export interface SignupResult { user: { id: string } | null; id: string; needsEmailConfirmation: boolean; }

function disabled(): never {
    throw new Error(AUTH_OPERATION_DISABLED);
}

// ============================================================================
// USER FUNCTIONS
// ============================================================================

/** The signed-in user from the BFF principal; null when there is no portal session. */
export async function getCurrentUser(): Promise<User | null> {
    const principal = currentWebSessionPrincipal() ?? (await webSessionStatus());
    return principal ? principalToUser(principal) : null;
}

export async function fetchUserProfile(userId: string, readOptions: UserDataReadOptions = {}) {
    // INV-TRUTH-001: a rejected profile read is not "no profile". Propagate it
    // so onboarding callers cannot route an existing user to signup.
    // Concurrent readers (AuthContext, onboarding checks) share one request.
    // Only the named no-profile answer is null (feature 21 OP-4).
    const read = () =>
        profileOrNoProfile(async () => {
            // Called with no expected type, so the data keeps the client's own type.
            const response = await backendApi.get('/users/me/profile');
            return response;
        });
    return readUserData('profile', read, { ...readOptions, subject: userId });
}

// ============================================================================
// OAUTH FUNCTIONS (disabled in release 1, O-05-1)
// ============================================================================

export async function signInWithOAuth(_provider: 'google' | 'azure' | 'facebook' | 'twitter'): Promise<never> {
    return disabled();
}

/** OAuth callback helpers: no OAuth ceremony exists, so no callback can run. */
export async function getProfileForOAuthCallback(_userId: string): Promise<never> {
    return disabled();
}

export async function getUserRolesForOAuthCallback(_userId: string, _tenantId: string): Promise<never> {
    return disabled();
}

// ============================================================================
// SIGNUP FUNCTIONS (disabled, OWNER-IDENTITY-001)
// ============================================================================

export async function signUpWithEmail(
    _email: string,
    _password: string,
    _fullName: string,
    _firstName: string,
    _lastName: string,
    _setupType: 'standalone' | 'group' | null,
    _schoolName?: string,
    _schoolType?: string,
    _country?: string,
): Promise<never> {
    return disabled();
}

// ============================================================================
// PASSWORD SIGN-IN (BFF only, FR-002)
// ============================================================================

/**
 * Establishes the opaque BFF session. The browser never receives a provider
 * session, so `session` is always null. Every rejection is identity-opaque;
 * there is no "email not confirmed" branch (that would enumerate accounts).
 */
export async function getOrCreateSession(email: string, password: string): Promise<{ session: null; needsEmailConfirmation: false }> {
    await signInWithPassword(email, password);
    return { session: null, needsEmailConfirmation: false };
}

export async function signInWithPassword(email: string, password: string): Promise<{ user: { id: string } | null }> {
    try {
        rememberSignInEmail(email);
        const principal = await webSessionLogin(email, password);
        return { user: { id: principal.userId } };
    } catch (error) {
        if (error instanceof WebSessionError && error.failure === 'unavailable') throw error;
        throw new Error(GENERIC_LOGIN_FAILURE);
    }
}

// ============================================================================
// TENANT SETUP FUNCTIONS
// ============================================================================

// DEAD/SUPERSEDED: these two helpers posted to /onboarding/init-standalone and
// /onboarding/init-group, which never existed on the backend. They throw if
// ever called so a regression is loud rather than a silent 404. Use
// setupService.initializeTenant / initializeGroupTenant instead.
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

/** BFF sign-in that reports only success/failure (no reason, identity-opaque). */
export async function trySignInSilent(email: string, password: string): Promise<boolean> {
    try { await signInWithPassword(email, password); return true; } catch { return false; }
}

export async function trySignInForExistingUser(email: string, password: string): Promise<{ success: boolean; userId: string | null }> {
    try {
        const { user } = await signInWithPassword(email, password);
        return { success: true, userId: user?.id ?? null };
    } catch {
        return { success: false, userId: null };
    }
}
