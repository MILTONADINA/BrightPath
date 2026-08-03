import { ROLE_HIERARCHY, PERMISSIONS } from "@/lib/rbac-constants";
import type { UserRole } from "./auth-types";

/**
 * Check if the user has a specific role.
 */
export function checkHasRole(roles: UserRole[], role: string): boolean {
  return roles.some((r) => r.role === role);
}

/**
 * Check if the user has any of the given roles.
 */
export function checkHasAnyRole(roles: UserRole[], roleList: string[]): boolean {
  return roles.some((r) => roleList.includes(r.role));
}

/**
 * Check if the user has a specific permission based on their roles.
 * Admins, platform admins, and owners have all permissions.
 */
export function checkHasPermission(roles: UserRole[], permission: string): boolean {
  if (
    checkHasRole(roles, "admin") ||
    checkHasRole(roles, "platform_admin") ||
    checkHasRole(roles, "owner")
  ) {
    return true;
  }

  const rolePermissions = PERMISSIONS;

  return roles.some((r) => {
    const perms = rolePermissions[r.role] || [];
    return perms.includes(permission);
  });
}

/**
 * Get the highest role hierarchy level for the user's roles.
 */
export function getRoleHierarchyLevel(roles: UserRole[]): number {
  const hierarchyLevels = ROLE_HIERARCHY;
  return Math.max(...roles.map((r) => hierarchyLevels[r.role] || 0));
}

/**
 * Normalize raw role strings from the database into UserRole objects.
 * Handles aliasing (e.g. finance_officer -> finance, school_admin -> admin).
 */
export function normalizeRoles(rawRoles: { role?: string }[]): UserRole[] {
  const normalized: UserRole[] = [];

  rawRoles.forEach((r) => {
    const raw = String(r.role || "");
    if (raw) {
      let role = raw;
      if (role === 'finance_officer') role = 'finance';
      if (role === 'head_of_department') role = 'hod';
      if (role === 'school_admin') role = 'admin';
      if (role === 'school_owner') role = 'owner';
      if (role === 'super_admin') role = 'platform_admin';

      normalized.push({ role: role as UserRole["role"] });
    }
  });

  return normalized;
}
