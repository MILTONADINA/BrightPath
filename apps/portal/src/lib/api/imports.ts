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

// NOTE: The backend implements no /admin/imports/* routes (no imports
// controller exists). These helpers throw an explicit "not available" error
// instead of firing guaranteed-404 requests; the calling import wizard and
// bulk-invitation flows surface the message via their existing error handling.
// Re-point to real routes once the backend ships an imports controller.
const IMPORTS_UNAVAILABLE = 'Bulk import is not available yet.';

/**
 * Acquire import lock
 */
export async function acquireImportLock(
  _tenantId: string,
  _entityType: string,
  _userId: string
): Promise<ImportLockResult> {
  throw new Error(IMPORTS_UNAVAILABLE);
}

/**
 * Release import lock
 */
export async function releaseImportLock(
  _tenantId: string,
  _entityType: string,
  _userId: string
): Promise<void> {
  throw new Error(IMPORTS_UNAVAILABLE);
}

/**
 * Fetch import details by ID
 */
export async function fetchImportDetails(_importId: string): Promise<Record<string, unknown> | null> {
  return null;
}

/**
 * Validate bulk user import data
 */
export async function validateBulkUserImport(_params: {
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
  throw new Error(IMPORTS_UNAVAILABLE);
}

/**
 * Create bulk invitations via backend
 */
export async function createBulkInvitations(_params: {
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
  throw new Error(IMPORTS_UNAVAILABLE);
}
