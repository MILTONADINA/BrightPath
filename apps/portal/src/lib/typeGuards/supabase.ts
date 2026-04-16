/**
 * Supabase Response Type Guards and Safe Cast Utilities
 */

import { isArray, isObject, isString } from "./primitives";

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
