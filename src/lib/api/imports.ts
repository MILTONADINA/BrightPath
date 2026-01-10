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
