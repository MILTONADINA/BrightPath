/**
 * General User Context API
 *
 * Centralized user/profile context functions used across many components.
 * NOTE: Auth operations use Supabase client directly for security.
 * Profile data is fetched from backend API.
 */

import { supabase } from '@/integrations/supabase/client';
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
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error) throw error;
  return user;
}

/**
 * Get current user's profile with tenant context
 */
export async function getCurrentUserProfile() {
  // Get auth user from Supabase (client-side auth)
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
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
