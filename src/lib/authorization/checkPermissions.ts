/**
 * Authorization Check Utilities
 * Provides permission checking before mutations
 */

import { supabase } from "@/integrations/supabase/client";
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
    // Get user roles
    const { data: roles, error: rolesError } = await supabase
      .from("user_roles")
      .select("role, school_id")
      .eq("user_id", userId);

    if (rolesError) {
      prodConsole.error("Failed to fetch user roles:", rolesError);
      return { allowed: false, reason: "Failed to verify permissions" };
    }

    if (!roles || roles.length === 0) {
      return { allowed: false, reason: "User has no assigned roles" };
    }

    const userRoles = roles.map(r => r.role) as AppRole[];

    // Check role-based permissions
    const hasPermission = checkRolePermission(userRoles, action, entityType);

    if (!hasPermission) {
      return {
        allowed: false,
        reason: `Role ${userRoles.join(", ")} does not have permission to ${action} ${entityType}`,
      };
    }

    // Additional entity-specific checks
    if (entityId) {
      const entityCheck = await checkEntityAccess(userId, entityType, entityId, userRoles);
      if (!entityCheck.allowed) {
        return entityCheck;
      }
    }

    return { allowed: true };
  } catch (error) {
    prodConsole.error("Permission check failed:", error);
    // Fail closed - deny access on error
    return { allowed: false, reason: "Permission check failed" };
  }
}

/**
 * Check if role has permission for action
 */
function checkRolePermission(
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
      schools: ["create", "read", "update", "delete"], // Can manage schools in network
    },
    org_admin: {
      // Organization-level admin: can manage schools, billing, but not student data directly
      schools: ["create", "read", "update"],
      staff: ["read"], // Can view but not directly edit student data
      invoices: ["read"], // Can view billing
      payments: ["read"],
      students: ["read"], // Read-only access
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
 * Check if user has access to specific entity
 */
async function checkEntityAccess(
  userId: string,
  entityType: string,
  entityId: string,
  roles: AppRole[]
): Promise<PermissionCheck> {
  try {
    // Get user profile for tenant_id
    const { data: profile } = await supabase
      .from("profiles")
      .select("tenant_id, school_id")
      .eq("id", userId)
      .maybeSingle();

    if (!profile) {
      return { allowed: false, reason: "User profile not found" };
    }

    // Check tenant isolation
    let query = supabase.from(entityType).select("tenant_id").eq("id", entityId);

    // For some entities, check school_id instead
    if (["students", "staff", "class_sections"].includes(entityType)) {
      query = query.select("tenant_id, school_id").eq("id", entityId);
    }

    const { data: entity, error } = await query.maybeSingle();

    if (error) {
      return { allowed: false, reason: "Failed to verify entity access" };
    }

    if (!entity) {
      return { allowed: false, reason: "Entity not found" };
    }

    // Check tenant isolation
    if (entity.tenant_id && entity.tenant_id !== profile.tenant_id) {
      return { allowed: false, reason: "Access denied: different tenant" };
    }

    // Check school isolation for school-scoped entities
    if ("school_id" in entity && entity.school_id && entity.school_id !== profile.school_id) {
      // Allow if user is platform_admin or owner
      if (!roles.includes("platform_admin") && !roles.includes("owner")) {
        return { allowed: false, reason: "Access denied: different school" };
      }
    }

    return { allowed: true };
  } catch (error) {
    prodConsole.error("Entity access check failed:", error);
    return { allowed: false, reason: "Access check failed" };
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

