/**
 * Type guard utilities for runtime type checking
 * Replaces 'any' types with proper TypeScript guards
 */

/**
 * Check if value is a valid Date object
 */
export function isValidDate(value: unknown): value is Date {
  return value instanceof Date && !isNaN(value.getTime());
}

/**
 * Check if value is a non-empty string
 */
export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Check if value is a valid UUID
 */
export function isUUID(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(value);
}

/**
 * Check if value is a valid email
 */
export function isEmail(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(value);
}

/**
 * Check if value is a valid number (not NaN, not Infinity)
 */
export function isValidNumber(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value);
}

/**
 * Check if value is a positive number
 */
export function isPositiveNumber(value: unknown): value is number {
  return isValidNumber(value) && value > 0;
}

/**
 * Check if value is an integer
 */
export function isInteger(value: unknown): value is number {
  return isValidNumber(value) && Number.isInteger(value);
}

/**
 * Check if value is a valid array
 */
export function isArray<T = unknown>(value: unknown): value is T[] {
  return Array.isArray(value);
}

/**
 * Check if value is a non-empty array
 */
export function isNonEmptyArray<T = unknown>(value: unknown): value is [T, ...T[]] {
  return Array.isArray(value) && value.length > 0;
}

/**
 * Check if value is any non-null object (arrays and class instances included),
 * viewed as a string-keyed record. Use {@link isPlainObject} to exclude those.
 */
export function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Check if value is a plain object
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

/**
 * Check if value is null or undefined
 */
export function isNullish(value: unknown): value is null | undefined {
  return value === null || value === undefined;
}

/**
 * Check if value has a specific property
 */
export function hasProperty<K extends string>(
  obj: unknown,
  key: K
): obj is Record<K, unknown> {
  return isPlainObject(obj) && key in obj;
}

/**
 * Assert that value is defined (throws if null/undefined)
 */
export function assertDefined<T>(value: T | null | undefined, message?: string): asserts value is T {
  if (isNullish(value)) {
    throw new Error(message || 'Value is null or undefined');
  }
}

/**
 * Assert that condition is true (throws if false)
 */
export function assert(condition: unknown, message?: string): asserts condition {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

/**
 * Type guard for Supabase error
 */
export interface SupabaseError {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
}

export function isSupabaseError(error: unknown): error is SupabaseError {
  return (
    isPlainObject(error) &&
    hasProperty(error, 'message') &&
    typeof error.message === 'string'
  );
}

/**
 * Type guard for invoice status
 */
export type InvoiceStatus = 'draft' | 'pending' | 'paid' | 'overdue' | 'cancelled' | 'partial';

export function isInvoiceStatus(value: unknown): value is InvoiceStatus {
  return (
    typeof value === 'string' &&
    ['draft', 'pending', 'paid', 'overdue', 'cancelled', 'partial'].includes(value)
  );
}

/**
 * Type guard for payment status
 */
export type PaymentStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'refunded';

export function isPaymentStatus(value: unknown): value is PaymentStatus {
  return (
    typeof value === 'string' &&
    ['pending', 'processing', 'completed', 'failed', 'refunded'].includes(value)
  );
}

/**
 * Type guard for app role
 * @see backend/src/auth/app-roles.ts for canonical list
 */
export type AppRole =
  | 'platform_admin'
  | 'vendor'
  | 'owner'
  | 'org_admin'
  | 'admin'
  | 'principal'
  | 'deputy_principal'
  | 'deputy_academics'
  | 'director_of_studies'
  | 'senior_master'
  | 'hod'
  | 'exam_officer'
  | 'finance'
  | 'bursar'
  | 'teacher'
  | 'class_teacher'
  | 'librarian'
  | 'parent'
  | 'student'
  // University roles
  | 'vice_chancellor'
  | 'deputy_vice_chancellor'
  | 'registrar'
  | 'dean'
  | 'lecturer'
  | 'professor'
  // TVET roles
  | 'tvet_principal'
  | 'instructor';

const VALID_APP_ROLES: AppRole[] = [
  'platform_admin',
  'vendor',
  'owner',
  'org_admin',
  'admin',
  'principal',
  'deputy_principal',
  'deputy_academics',
  'director_of_studies',
  'senior_master',
  'hod',
  'exam_officer',
  'finance',
  'bursar',
  'teacher',
  'class_teacher',
  'librarian',
  'parent',
  'student',
  'vice_chancellor',
  'deputy_vice_chancellor',
  'registrar',
  'dean',
  'lecturer',
  'professor',
  'tvet_principal',
  'instructor',
];

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === 'string' && VALID_APP_ROLES.includes(value as AppRole);
}
