/**
 * Authorization Check Utilities - Backend-First Architecture
 * Provides permission checking before mutations
 */

import { backendApi } from "@/lib/api/backendApi";
import { prodConsole } from "@/lib/production-logger";
import type { AppRole } from "@/types/roles";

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
 * Check if role has permission for action (client-side helper)
 */
export function checkRolePermission(
  roles: AppRole[],
  action: string,
  entityType: string
): boolean {
  // Platform Admin has all permissions
  if (roles.includes("platform_admin")) {
    return true;
  }

  // Define role permissions
  const rolePermissions: Record<AppRole, Record<string, string[]>> = {
    platform_admin: {
      "*": ["*"], // All permissions
    },
    owner: {
      students: ["create", "read", "update", "delete"],
      staff: ["create", "read", "update", "delete"],
      invoices: ["create", "read", "update", "delete"],
      payments: ["create", "read", "update"],
      assessments: ["create", "read", "update", "delete"],
      grades: ["create", "read", "update", "delete"],
      attendance: ["create", "read", "update", "delete"],
      schools: ["create", "read", "update", "delete"],
    },
    org_admin: {
      schools: ["create", "read", "update"],
      staff: ["read"],
      invoices: ["read"],
      payments: ["read"],
      students: ["read"],
    },
    principal: {
      students: ["read", "update"],
      staff: ["read", "update"],
      invoices: ["read", "update"],
      payments: ["read"],
      assessments: ["read", "update"],
      grades: ["read", "update", "verify", "release"],
      attendance: ["read", "update"],
    },
    teacher: {
      students: ["read"],
      assessments: ["create", "read", "update"],
      grades: ["create", "read", "update"],
      attendance: ["create", "read", "update"],
    },
    finance: {
      invoices: ["create", "read", "update", "delete"],
      payments: ["create", "read", "update"],
      students: ["read"],
    },
    parent: {
      students: ["read"],
      invoices: ["read"],
      payments: ["read"],
      grades: ["read"],
      attendance: ["read"],
    },
    student: {
      grades: ["read"],
      attendance: ["read"],
      invoices: ["read"],
    },
    hod: {
      assessments: ["read", "verify"],
      grades: ["read", "verify"],
    },
    exam_officer: {
      assessments: ["read", "verify"],
      grades: ["read", "verify"],
    },
  };

  for (const role of roles) {
    const permissions = rolePermissions[role];
    if (!permissions) continue;

    // Check wildcard permissions
    if (permissions["*"]?.includes("*") || permissions["*"]?.includes(action)) {
      return true;
    }

    // Check entity-specific permissions
    const entityPerms = permissions[entityType];
    if (entityPerms?.includes("*") || entityPerms?.includes(action)) {
      return true;
    }
  }

  return false;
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
