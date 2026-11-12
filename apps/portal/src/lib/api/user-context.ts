/**
 * General User Context API
 *
 * Centralized user/profile context functions used across many components.
 * NOTE: Auth operations use Supabase client directly for security.
 * Profile data is fetched from backend API.
 */

import { getPortalAuthUser } from '@/lib/bff/web-session/principal-identity';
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
 * Get the signed-in user (FR-005: BFF principal projection in BFF mode, id
 * only; supabase.auth only on the dev/test transitional path).
 */
export async function getCurrentUser() {
  const { user, error } = await getPortalAuthUser();
  if (error) throw error;
  return user;
}

/**
 * Get current user's profile with tenant context
 */
export async function getCurrentUserProfile() {
  const { user, error: userError } = await getPortalAuthUser();
  if (userError || !user) return null;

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
