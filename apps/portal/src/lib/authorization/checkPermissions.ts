/**
 * Authorization Check Utilities - Backend-First Architecture
 * Provides permission checking before mutations
 */

import { backendApi } from "@/lib/api/backendApi";
import { prodConsole } from "@/lib/production-logger";

export interface PermissionCheck {
  allowed: boolean;
  reason?: string;
}

/**
 * Check if user has permission to perform action on entity
 */
export async function checkPermission(
  userId: string,
  action: string,
  entityType: string,
  entityId?: string
): Promise<PermissionCheck> {
  try {
    const { data } = await backendApi.post<PermissionCheck>('/auth/permissions/check', {
      userId,
      action,
      entityType,
      entityId
    });
    return data;
  } catch (error) {
    prodConsole.error("Permission check failed:", error);
    // Fail closed - deny access on error
    return { allowed: false, reason: "Permission check failed" };
  }
}

/**
 * Require permission - throws error if not allowed
 */
export async function requirePermission(
  userId: string,
  action: string,
  entityType: string,
  entityId?: string
): Promise<void> {
  const check = await checkPermission(userId, action, entityType, entityId);
  if (!check.allowed) {
    throw new Error(check.reason || "Permission denied");
  }
}
