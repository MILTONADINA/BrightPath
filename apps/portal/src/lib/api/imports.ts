/**
 * Imports API
 *
 * Centralized import-related database operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { supabase } from '@/integrations/supabase/client';
import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface ImportLockResult {
  success: boolean;
  error?: string;
}

// ============================================================================
// USER & PROFILE
// ============================================================================

/**
 * Get current user for import operations
 * NOTE: Auth must use Supabase client directly for security
 */
export async function getCurrentUserForImport() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error) throw error;
  return user;
}

/**
 * Get tenant ID for current user
 */
export async function getTenantIdForUser(userId: string): Promise<string | null> {
  const { data } = await backendApi.get<{ tenant_id: string }>(`/users/${userId}/tenant`);
  return data?.tenant_id ?? null;
}

// ============================================================================
// IMPORT LOCKS
// ============================================================================

/**
 * Acquire import lock
 */
export async function acquireImportLock(
  tenantId: string,
  entityType: string,
  userId: string
): Promise<ImportLockResult> {
  const { data } = await backendApi.post<ImportLockResult>('/admin/imports/lock/acquire', {
    tenantId,
    entityType,
    userId,
  });
  return data;
}

/**
 * Release import lock
 */
export async function releaseImportLock(
  tenantId: string,
  entityType: string,
  userId: string
): Promise<void> {
  await backendApi.post('/admin/imports/lock/release', {
    tenantId,
    entityType,
    userId,
  });
}

/**
 * Fetch import details by ID
 */
export async function fetchImportDetails(importId: string): Promise<Record<string, unknown> | null> {
  try {
    const { data } = await backendApi.get(`/admin/imports/${importId}`);
    return data;
  } catch {
    return null;
  }
}

/**
 * Validate bulk user import data
 */
export async function validateBulkUserImport(params: {
  emails: string[];
  usernames: string[];
  schoolId: string;
}): Promise<{
  existingPrincipalCount: number;
  pendingPrincipalCount: number;
  existingProfileEmails: string[];
  existingUsernames: string[];
  existingInvitationEmails: string[];
}> {
  const { data } = await backendApi.post('/admin/imports/validate-bulk-users', params);
  return data;
}

/**
 * Create bulk invitations via backend
 */
export async function createBulkInvitations(params: {
  users: Array<{
    email: string;
    full_name: string;
    phone?: string;
    role: string;
    username: string;
    temp_password: string;
  }>;
  tenantId: string;
  schoolId: string;
  invitedBy: string;
}): Promise<{
  results: Array<{
    success: boolean;
    credentials?: { email: string; name: string; username: string; temporaryPassword: string };
    error?: string;
    email?: string;
  }>;
}> {
  const { data } = await backendApi.post('/admin/imports/bulk-invitations', params);
  return data;
}
