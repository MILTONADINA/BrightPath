/**
 * Type Guards and Runtime Validation
 *
 * Provides type-safe validation utilities to replace unsafe `as unknown as` casts.
 * Part of Phase 4.2 Security Hardening.
 */

export {
  isString,
  isNumber,
  isBoolean,
  isDate,
  isNullish,
  isArray,
  isObject,
  isUUID,
  assertUUID,
  isEmail,
  assertDefined,
  ensureDefined,
} from "./primitives";

export type { UserRole, UserStatus, RiskLevel, Profile } from "./domain";
export {
  isUserRole,
  isUserStatus,
  isRiskLevel,
  isProfile,
} from "./domain";

export type { SupabaseError } from "./supabase";
export {
  isSupabaseError,
  safeParseJSON,
  safeGet,
  extractSupabaseData,
  extractSupabaseArray,
} from "./supabase";
