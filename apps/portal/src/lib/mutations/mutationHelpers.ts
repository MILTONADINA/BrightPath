/**
 * Mutation Helper Functions
 * Common patterns for authorization and audit logging
 */

import { getPortalAuthUser } from "@/lib/bff/web-session/principal-identity"; // FR-005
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
  // FR-005: BFF principal in BFF mode; supabase.auth only on the transitional path.
  const { user, error } = await getPortalAuthUser();
  if (error) throw error;
  if (!user) throw new Error("Not authenticated");

  const { data: profile } = await backendApi.get<{ tenant_id: string; id: string }>("/users/me/profile");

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
 * Check authorization and log audit event for create operations
 */
export async function createWithAuthAndAudit<T>(
  context: MutationContext,
  action: string,
  entityType: string,
  createFn: () => Promise<T>,
  options?: {
    entityIdExtractor?: (result: T) => string;
    description?: string;
    metadata?: Record<string, unknown>;
  }
): Promise<T> {
  // Check authorization
  await requirePermission(context.userId, "create", entityType);

  // Create entity
  const result = await createFn();

  // Log audit event
  const entityId = options?.entityIdExtractor ? options.entityIdExtractor(result) : undefined;
  await logAuditEvent({
    action,
    entity_type: entityType,
    entity_id: entityId,
    description: options?.description || `${action} ${entityType}`,
    metadata: options?.metadata,
    user_id: context.userId,
    tenant_id: context.tenantId,
  }).catch((err) => {
    prodConsole.error("Failed to log audit event:", err);
  });

  return result;
}

/**
 * Check authorization and log audit event for update operations
 */
export async function updateWithAuthAndAudit<T>(
  context: MutationContext,
  action: string,
  entityType: string,
  entityId: string,
  updateFn: () => Promise<T>,
  options?: {
    getOldValues?: () => Promise<Record<string, unknown> | null>;
    description?: string;
    metadata?: Record<string, unknown>;
  }
): Promise<T> {
  // Check authorization
  await requirePermission(context.userId, "update", entityType, entityId);

  // Get old values for audit log
  const oldValues = options?.getOldValues ? await options.getOldValues() : null;

  // Update entity
  const result = await updateFn();

  // Get new values (if result is an object)
  const newValues = typeof result === "object" && result !== null ? result as Record<string, unknown> : null;

  // Log audit event
  await logAuditEvent({
    action,
    entity_type: entityType,
    entity_id: entityId,
    description: options?.description || `${action} ${entityType}`,
    old_values: oldValues,
    new_values: newValues,
    metadata: options?.metadata,
    user_id: context.userId,
    tenant_id: context.tenantId,
  }).catch((err) => {
    prodConsole.error("Failed to log audit event:", err);
  });

  return result;
}

/**
 * Check authorization and log audit event for delete operations
 */
export async function deleteWithAuthAndAudit(
  context: MutationContext,
  action: string,
  entityType: string,
  entityId: string,
  deleteFn: () => Promise<void>,
  options?: {
    getEntityForAudit?: () => Promise<Record<string, unknown> | null>;
    description?: string;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  // Check authorization
  await requirePermission(context.userId, "delete", entityType, entityId);

  // Get entity data before deletion for audit
  const entityData = options?.getEntityForAudit ? await options.getEntityForAudit() : null;

  // Delete entity
  await deleteFn();

  // Log audit event
  await logAuditEvent({
    action,
    entity_type: entityType,
    entity_id: entityId,
    description: options?.description || `${action} ${entityType}`,
    metadata: {
      ...options?.metadata,
      ...(entityData || {}),
    },
    user_id: context.userId,
    tenant_id: context.tenantId,
  }).catch((err) => {
    prodConsole.error("Failed to log audit event:", err);
  });
}
