/**
 * Profile API Service
 *
 * Handles user profile operations.
 * All endpoints are authenticated via JWT.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface Profile {
  id: string;
  tenant_id: string | null;
  school_id: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  gender: string | null;
  avatar_url: string | null;
  status: string | null;
  onboarding_complete: boolean | null;
  consents: Record<string, unknown> | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface UpdateProfileInput {
  full_name?: string;
  email?: string | null;
  phone?: string | null;
  avatar_url?: string | null;
  gender?: string | null;
  date_of_birth?: string | null;
  bio?: string | null;
}

export interface UpdateConsentsInput {
  consents: Record<string, unknown>;
}

// ============================================
// API Functions
// ============================================

/**
 * Get current user's profile
 */
export async function getMyProfile(): Promise<Profile> {
  const { data } = await backendApi.get<Profile>('/users/me/profile');
  return data;
}

/**
 * Update current user's profile
 */
export async function updateMyProfile(input: UpdateProfileInput): Promise<Profile> {
  const { data } = await backendApi.patch<Profile>('/users/me/profile', input);
  return data;
}

/**
 * Update current user's consents
 */
export async function updateMyConsents(consents: Record<string, unknown>): Promise<Profile> {
  const { data } = await backendApi.patch<Profile>('/users/me/consents', { consents });
  return data;
}

/**
 * Mark current user's onboarding as complete
 */
export async function markOnboardingComplete(): Promise<Profile> {
  const { data } = await backendApi.post<Profile>('/users/me/onboarding-complete');
  return data;
}

// ============================================
// Additional Profile Functions
// ============================================

/**
 * Check if user must change password
 */
export async function fetchPasswordChangeStatus(): Promise<{ must_change_password: boolean }> {
  try {
    const { data } = await backendApi.get<{ must_change_password: boolean }>('/users/me/password-status');
    return data;
  } catch {
    return { must_change_password: false };
  }
}

/**
 * Fetch a single profile by ID.
 *
 * Hits the tenant-scoped admin route GET /users/:id (UsersAdminController.findOne),
 * which 404s when the id is not in the caller's tenant. The legacy
 * /users/profiles/:id path was never routed and always 404'd, so callers
 * (e.g. AssignHODDialog's "Current HOD" panel) silently got null.
 */
export async function fetchProfileById(id: string): Promise<Profile | null> {
  try {
    const { data } = await backendApi.get<Profile>(`/users/${id}`);
    return data;
  } catch {
    return null;
  }
}

/**
 * Fetch current user's organization ID
 */
export async function fetchMyOrganizationId(): Promise<string | null> {
  try {
    const { data } = await backendApi.get<{ organizationId: string | null }>('/users/me/organization');
    return data.organizationId;
  } catch {
    return null;
  }
}

/**
 * Mark password as changed (clear must_change_password flag)
 */
export async function markPasswordChanged(newPassword: string): Promise<void> {
  await backendApi.post('/users/me/password-changed', { newPassword });
}

/**
 * Log frontend error to backend
 */
export async function logFrontendError(params: {
  message: string;
  stack?: string;
  componentStack?: string;
}): Promise<void> {
  try {
    // Realigned to the canonical frontend-error sink (POST /logs/errors). The
    // backend derives tenant_id/user_id from the JWT and persists to error_logs.
    // componentStack is nested under context so it survives the DTO whitelist.
    await backendApi.post('/logs/errors', {
      message: params.message,
      stack: params.stack,
      context: params.componentStack
        ? { componentStack: params.componentStack }
        : undefined,
    });
  } catch {
    // Silently fail - we don't want error logging to cause more errors
  }
}
