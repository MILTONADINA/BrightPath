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
// Legacy Adapter Functions
// ============================================

import { supabase } from '@/integrations/supabase/client';

export async function fetchProfilesByIds(ids: string[]): Promise<Partial<Profile>[]> {
  if (!ids.length) return [];
  
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, phone, full_name")
    .in("id", ids);

  if (error) throw error;
  return data || [];
}

export async function fetchMyOrganizationId(): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  // Try to find organization_id from school or other relation if not on profile
  // For now, checking if it exists on profile directly via raw query since type is missing it
  const { data, error } = await supabase
    .from("profiles")
    .select("organization_id") // checking if this column exists
    .eq("id", user.id)
    .single();

  if (error || !data) {
     // Fallback: use tenant_id from context or metadata if available, 
     // or fetch school and get organization_id from there
     return null;
  }
  
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data as any).organization_id;
}
