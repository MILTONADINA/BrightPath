/**
 * Case Transformer Utility
 * Converts between snake_case (database) and camelCase (TypeScript)
 *
 * Usage:
 * - snakeToCamel(apiResponse) → camelCase object for components
 * - camelToSnake(formData) → snake_case object for database
 */

// Type utilities for case conversion
type SnakeToCamelCase<S extends string> = S extends `${infer T}_${infer U}`
  ? `${T}${Capitalize<SnakeToCamelCase<U>>}`
  : S;

type CamelToSnakeCase<S extends string> = S extends `${infer T}${infer U}`
  ? T extends Capitalize<T>
    ? `_${Lowercase<T>}${CamelToSnakeCase<U>}`
    : `${T}${CamelToSnakeCase<U>}`
  : S;

// Convert object keys from snake_case to camelCase
export type SnakeToCamelObject<T> = T extends Array<infer U>
  ? Array<SnakeToCamelObject<U>>
  : T extends object
  ? {
      [K in keyof T as K extends string
        ? SnakeToCamelCase<K>
        : K]: SnakeToCamelObject<T[K]>;
    }
  : T;

// Convert object keys from camelCase to snake_case
export type CamelToSnakeObject<T> = T extends Array<infer U>
  ? Array<CamelToSnakeObject<U>>
  : T extends object
  ? {
      [K in keyof T as K extends string
        ? CamelToSnakeCase<K>
        : K]: CamelToSnakeObject<T[K]>;
    }
  : T;

/**
 * Convert a snake_case string to camelCase
 */
export function snakeToCamelString(str: string): string {
  return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
}

/**
 * Convert a camelCase string to snake_case
 */
export function camelToSnakeString(str: string): string {
  return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

/**
 * Check if a value is a plain object (not null, array, Date, etc.)
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date) &&
    !(value instanceof RegExp)
  );
}

/**
 * Convert an object's keys from snake_case to camelCase (deep)
 * Use this when receiving data FROM the database/API
 *
 * @example
 * const apiResponse = { tenant_id: '123', created_at: '2024-01-01' };
 * const camelData = snakeToCamel(apiResponse);
 * // Result: { tenantId: '123', createdAt: '2024-01-01' }
 */
export function snakeToCamel<T>(obj: T): SnakeToCamelObject<T> {
  if (Array.isArray(obj)) {
    return obj.map((item) => snakeToCamel(item)) as SnakeToCamelObject<T>;
  }

  if (!isPlainObject(obj)) {
    return obj as SnakeToCamelObject<T>;
  }

  const result: Record<string, unknown> = {};
  for (const key of Object.keys(obj)) {
    const camelKey = snakeToCamelString(key);
    const value = obj[key];
    result[camelKey] = snakeToCamel(value);
  }

  return result as SnakeToCamelObject<T>;
}

/**
 * Convert an object's keys from camelCase to snake_case (deep)
 * Use this when sending data TO the database/API
 *
 * @example
 * const formData = { tenantId: '123', createdAt: '2024-01-01' };
 * const dbData = camelToSnake(formData);
 * // Result: { tenant_id: '123', created_at: '2024-01-01' }
 */
export function camelToSnake<T>(obj: T): CamelToSnakeObject<T> {
  if (Array.isArray(obj)) {
    return obj.map((item) => camelToSnake(item)) as CamelToSnakeObject<T>;
  }

  if (!isPlainObject(obj)) {
    return obj as CamelToSnakeObject<T>;
  }

  const result: Record<string, unknown> = {};
  for (const key of Object.keys(obj)) {
    const snakeKey = camelToSnakeString(key);
    const value = obj[key];
    result[snakeKey] = camelToSnake(value);
  }

  return result as CamelToSnakeObject<T>;
}

/**
 * Type helper to convert Supabase Row types to camelCase interfaces
 *
 * @example
 * import { Database } from '@/integrations/supabase/types';
 * type AcademicYearRow = Database['public']['Tables']['academic_years']['Row'];
 * type AcademicYear = ToCamelCase<AcademicYearRow>;
 * // Now has camelCase properties: tenantId, createdAt, etc.
 */
export type ToCamelCase<T> = SnakeToCamelObject<T>;

/**
 * Type helper to convert camelCase interfaces back to snake_case for inserts
 *
 * @example
 * type AcademicYearInsert = ToSnakeCase<AcademicYear>;
 * // Has snake_case properties: tenant_id, created_at, etc.
 */
export type ToSnakeCase<T> = CamelToSnakeObject<T>;

/**
 * Wrapper for legacy `{ data, error }` results that converts data to camelCase.
 * Browser business-data callers must obtain the result through `backendApi`;
 * this shape helper is not permission to query Supabase directly.
 *
 * @example
 * const response = await backendApi.get('/academic-years');
 * const { data } = await withCamelCase(
 *   Promise.resolve({ data: response.data, error: null })
 * );
 * // data is now in camelCase
 */
export async function withCamelCase<T>(
  query: Promise<{ data: T | null; error: Error | null }>
): Promise<{ data: SnakeToCamelObject<T> | null; error: Error | null }> {
  const { data, error } = await query;
  return {
    data: data ? snakeToCamel(data) : null,
    error,
  };
}

/**
 * Convert form data to snake_case for a backend API contract that explicitly
 * requires snake_case.
 *
 * @example
 * const formData = { tenantId: '123', schoolName: 'Test School' };
 * await backendApi.post('/schools', toDbFormat(formData));
 */
export function toDbFormat<T>(data: T): CamelToSnakeObject<T> {
  return camelToSnake(data);
}

/**
 * Convert API response to camelCase for use in components
 *
 * @example
 * const response = await backendApi.get('/schools');
 * const schools = fromDbFormat(response.data);
 * // schools now has camelCase properties
 */
export function fromDbFormat<T>(data: T): SnakeToCamelObject<T> {
  return snakeToCamel(data);
}
