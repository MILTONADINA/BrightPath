import { PERMISSIONS } from "@/lib/rbac-constants";
import type { UserRole } from "./auth-types";

const ROLE_ALIASES: Record<string, UserRole["role"]> = {
  accountant: "finance",
  finance_officer: "finance",
  head_of_department: "hod",
  head_teacher: "principal",
  headmaster: "principal",
  headmistress: "principal",
  school_admin: "admin",
  school_owner: "owner",
  super_admin: "platform_admin",
  university_bursar: "finance",
};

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
 * Normalize raw role strings from the database into UserRole objects.
 * Handles aliasing (e.g. finance_officer -> finance, school_admin -> admin).
 */
export function normalizeRoles(rawRoles: { role?: string }[]): UserRole[] {
  const normalized: UserRole[] = [];

  rawRoles.forEach((r) => {
    const raw = String(r.role || "").toLowerCase().trim();
    if (raw) {
      const role = ROLE_ALIASES[raw] ?? raw;
      normalized.push({ role: role as UserRole["role"] });
    }
  });

  return normalized;
}
