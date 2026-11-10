/**
 * General User Context API
 *
 * Centralized user/profile context functions used across many components.
 * NOTE: Auth operations use Supabase client directly for security.
 * Profile data is fetched from backend API.
 */

import { getAuthenticatedUser } from '@/lib/auth/bff-identity';
import { backendApi } from './backendApi';

export interface UserProfile {
  id: string;
  tenant_id: string;
  school_id?: string | null;
  email?: string | null;
  full_name?: string | null;
  phone?: string | null;
  avatar?: string | null;
  role: string;
  status: string;
  preferences?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

/**
 * Current user identity: the adopted BFF principal under ADR-005, otherwise
 * the Supabase Auth user (legacy transport).
 */
export async function getCurrentUser() {
  return getAuthenticatedUser();
}

/**
 * Get current user's profile with tenant context
 */
export async function getCurrentUserProfile() {
  let user: Awaited<ReturnType<typeof getAuthenticatedUser>>;
  try {
    user = await getAuthenticatedUser();
  } catch {
    return null;
  }
  if (!user) return null;

  // Get profile from backend API
  const { data: profile } = await backendApi.get<UserProfile>('/users/me/profile');
  return { user, profile };
}

/**
 * Get user's tenant ID
 */
export async function getCurrentTenantId(): Promise<string | null> {
  const result = await getCurrentUserProfile();
  return result?.profile?.tenant_id || null;
}
