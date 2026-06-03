/**
 * Domain-specific Type Guards: user roles, status, risk, profile.
 */

import { isString, isUUID, isEmail, isObject } from "./primitives";

/**
 * User roles - matches backend app-roles.ts
 * @see backend/src/auth/app-roles.ts for canonical list
 */
export type UserRole =
  | "platform_admin"
  | "vendor"
  | "owner"
  | "org_admin"
  | "admin"
  | "principal"
  | "deputy_principal"
  | "deputy_academics"
  | "director_of_studies"
  | "senior_master"
  | "hod"
  | "exam_officer"
  | "finance"
  | "bursar"
  | "teacher"
  | "class_teacher"
  | "librarian"
  | "parent"
  | "student"
  // University roles
  | "vice_chancellor"
  | "deputy_vice_chancellor"
  | "registrar"
  | "dean"
  | "lecturer"
  | "professor"
  // TVET roles
  | "tvet_principal"
  | "instructor";

const VALID_ROLES: UserRole[] = [
  "platform_admin",
  "vendor",
  "owner",
  "org_admin",
  "admin",
  "principal",
  "deputy_principal",
  "deputy_academics",
  "director_of_studies",
  "senior_master",
  "hod",
  "exam_officer",
  "finance",
  "bursar",
  "teacher",
  "class_teacher",
  "librarian",
  "parent",
  "student",
  "vice_chancellor",
  "deputy_vice_chancellor",
  "registrar",
  "dean",
  "lecturer",
  "professor",
  "tvet_principal",
  "instructor",
];

export function isUserRole(value: unknown): value is UserRole {
  return isString(value) && VALID_ROLES.includes(value as UserRole);
}

export type UserStatus = "active" | "inactive" | "suspended" | "pending";

const VALID_STATUSES: UserStatus[] = [
  "active",
  "inactive",
  "suspended",
  "pending",
];

export function isUserStatus(value: unknown): value is UserStatus {
  return isString(value) && VALID_STATUSES.includes(value as UserStatus);
}

export type RiskLevel = "low" | "moderate" | "high" | "critical";

const VALID_RISK_LEVELS: RiskLevel[] = ["low", "moderate", "high", "critical"];

export function isRiskLevel(value: unknown): value is RiskLevel {
  return isString(value) && VALID_RISK_LEVELS.includes(value as RiskLevel);
}

// ============================================
// Profile Type Guard
// ============================================

export interface Profile {
  id: string;
  tenant_id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
}

export function isProfile(value: unknown): value is Profile {
  if (!isObject(value)) return false;

  return (
    isUUID(value.id) &&
    isUUID(value.tenant_id) &&
    isString(value.first_name) &&
    isString(value.last_name) &&
    isEmail(value.email) &&
    isUserRole(value.role) &&
    isUserStatus(value.status)
  );
}
