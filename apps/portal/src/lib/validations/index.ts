/**
 * Centralized validation exports
 * All form schemas for type-safe validation
 */

export * from "./student";
export * from "./staff";
export * from "./grade";
export * from "./messaging";
export * from "./payment";
export * from "./attendance";

import { ZodError } from "zod";

/**
 * Format Zod validation errors for user-friendly display
 */
export function formatValidationErrors(error: ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  
  error.issues.forEach((err) => {
    const path = err.path.join(".");
    errors[path] = err.message;
  });
  
  return errors;
}

/**
 * Validate data and return formatted errors
 */
export function validateWithErrors<T>(
  schema: { parse: (data: unknown) => T },
  data: unknown
): { success: true; data: T } | { success: false; errors: Record<string, string> } {
  try {
    const validated = schema.parse(data);
    return { success: true, data: validated };
  } catch (error) {
    if (error instanceof ZodError) {
      return { success: false, errors: formatValidationErrors(error) };
    }
    return { success: false, errors: { _general: "Validation failed" } };
  }
}

/**
 * Server-side validation helper for edge functions
 */
export function validateRequest<T>(
  schema: { parse: (data: unknown) => T },
  data: unknown
): { valid: true; data: T } | { valid: false; error: string } {
  try {
    const validated = schema.parse(data);
    return { valid: true, data: validated };
  } catch (error) {
    if (error instanceof ZodError) {
      const firstError = error.issues[0];
      return {
        valid: false,
        error: firstError
          ? `${firstError.path.join(".")}: ${firstError.message}`
          : "Invalid request data",
      };
    }
    return { valid: false, error: "Invalid request data" };
  }
}
