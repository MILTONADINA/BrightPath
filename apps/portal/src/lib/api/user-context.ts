/**
 * General User Context API
 *
 * Centralized user/profile context functions used across many components.
 * NOTE: Auth operations use Supabase client directly for security.
 * Profile data is fetched from backend API.
 */

import { getUser } from '@/lib/auth/authService';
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
 * Get current user from Supabase Auth
 * NOTE: This must use Supabase client directly for auth security
 */
export async function getCurrentUser() {
  // FR-011: derived from the BFF principal; no provider session in the browser.
  return getUser();
}

/**
 * Get current user's profile with tenant context
 */
export async function getCurrentUserProfile() {
  // FR-011: the principal comes from the BFF web session.
  const user = await getUser();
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
