/**
 * Mutation Helper Utilities
 * Provides authorization checks and audit logging for mutations
 */

import { supabase } from "@/integrations/supabase/client"; // auth only
import { backendApi } from "@/lib/api/backendApi";
import { prodConsole } from "@/lib/production-logger";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export interface MutationContext {
  userId: string;
  tenantId: string;
  profileId?: string;
}

/**
 * Get mutation context from authenticated user
 */
export async function getMutationContext(): Promise<MutationContext> {
  // auth call - allowed
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // TODO: Create backend endpoint GET /auth/profile/context (returns tenant_id, id)
  const { data: profile } = await backendApi.get<{ tenant_id: string; id: string }>("/auth/profile/context");

  if (!profile?.tenant_id) {
    throw new Error("User profile is not fully loaded");
  }

  return {
    userId: user.id,
    tenantId: profile.tenant_id,
    profileId: profile.id,
  };
}

/**
 * Check authorization before mutation
 */
export async function checkAuth(
  userId: string,
  action: string,
  entityType: string,
  entityId?: string
): Promise<void> {
  await requirePermission(userId, action, entityType, entityId);
}

/**
 * Log audit event for mutation
 */
export async function logMutation(
  action: string,
  entityType: string,
  context: MutationContext,
  options?: {
    entityId?: string;
    description?: string;
    oldValues?: Record<string, unknown>;
    newValues?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  try {
    await logAuditEvent({
      action,
      entity_type: entityType,
      entity_id: options?.entityId,
      description: options?.description || `${action} ${entityType}`,
      old_values: options?.oldValues,
      new_values: options?.newValues,
      metadata: options?.metadata,
      user_id: context.userId,
      tenant_id: context.tenantId,
    });
  } catch (error) {
    // Don't fail mutation if audit logging fails
    prodConsole.error("Failed to log audit event:", error);
  }
}

/**
 * Get entity data before update/delete for audit logging
 */
export async function getEntityForAudit<T>(
  table: string,
  id: string,
  tenantId: string,
  _select?: string
): Promise<T | null> {
  try {
    // TODO: Create backend endpoint GET /admin/entity-for-audit/:table/:id?tenantId=...
    const { data } = await backendApi.get<T>(`/admin/entity-for-audit/${table}/${id}`, {
      params: { tenantId },
    });
    return data ?? null;
  } catch (error) {
    prodConsole.error(`Failed to fetch ${table} for audit:`, error);
    return null;
  }
}

