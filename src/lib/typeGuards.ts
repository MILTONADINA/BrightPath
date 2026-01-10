/**
 * Type Guards and Runtime Validation
 *
 * Provides type-safe validation utilities to replace unsafe `as unknown as` casts.
 * Part of Phase 4.2 Security Hardening.
 */

// ============================================
// Primitive Type Guards
// ============================================

export function isString(value: unknown): value is string {
  return typeof value === "string";
}

export function isNumber(value: unknown): value is number {
  return typeof value === "number" && !isNaN(value);
}

export function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

export function isDate(value: unknown): value is Date {
  return value instanceof Date && !isNaN(value.getTime());
}

export function isNullish(value: unknown): value is null | undefined {
  return value === null || value === undefined;
}

export function isArray<T>(
  value: unknown,
  itemGuard?: (item: unknown) => item is T
): value is T[] {
  if (!Array.isArray(value)) return false;
  if (itemGuard) {
    return value.every(itemGuard);
  }
  return true;
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// ============================================
// UUID Validation
// ============================================

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUUID(value: unknown): value is string {
  return isString(value) && UUID_REGEX.test(value);
}

export function assertUUID(
  value: unknown,
  name = "value"
): asserts value is string {
  if (!isUUID(value)) {
    throw new TypeError(
      `Expected ${name} to be a valid UUID, got: ${typeof value}`
    );
  }
}

// ============================================
// Email Validation
// ============================================

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(value: unknown): value is string {
  return isString(value) && EMAIL_REGEX.test(value);
}

// ============================================
// Domain Type Guards
// ============================================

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

// ============================================
// Safe Cast Utilities
// ============================================

/**
 * Safely parse and validate JSON with type checking
 */
export function safeParseJSON<T>(
  json: string,
  validator: (value: unknown) => value is T
): T | null {
  try {
    const parsed = JSON.parse(json);
    return validator(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Safely get a property from an object with type checking
 */
export function safeGet<T>(
  obj: unknown,
  key: string,
  validator: (value: unknown) => value is T
): T | undefined {
  if (!isObject(obj)) return undefined;
  const value = obj[key];
  return validator(value) ? value : undefined;
}

/**
 * Assert that a value is defined (not null or undefined)
 */
export function assertDefined<T>(
  value: T | null | undefined,
  name = "value"
): asserts value is T {
  if (value === null || value === undefined) {
    throw new Error(`Expected ${name} to be defined`);
  }
}

/**
 * Non-null assertion that throws with a descriptive message
 */
export function ensureDefined<T>(
  value: T | null | undefined,
  name = "value"
): T {
  if (value === null || value === undefined) {
    throw new Error(`Expected ${name} to be defined`);
  }
  return value;
}

// ============================================
// Supabase Response Type Guards
// ============================================

export interface SupabaseError {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
}

export function isSupabaseError(value: unknown): value is SupabaseError {
  if (!isObject(value)) return false;
  return isString(value.message);
}

/**
 * Safe extraction of data from Supabase response
 */
export function extractSupabaseData<T>(
  response: { data: unknown; error: unknown },
  validator: (value: unknown) => value is T
): T {
  if (response.error) {
    const error = isSupabaseError(response.error)
      ? response.error
      : { message: "Unknown error" };
    throw new Error(error.message);
  }

  if (!validator(response.data)) {
    throw new Error("Invalid data structure returned from database");
  }

  return response.data;
}

/**
 * Safe extraction of array data from Supabase response
 */
export function extractSupabaseArray<T>(
  response: { data: unknown; error: unknown },
  itemValidator: (value: unknown) => value is T
): T[] {
  if (response.error) {
    const error = isSupabaseError(response.error)
      ? response.error
      : { message: "Unknown error" };
    throw new Error(error.message);
  }

  if (!isArray(response.data, itemValidator)) {
    throw new Error("Invalid array data structure returned from database");
  }

  return response.data;
}
