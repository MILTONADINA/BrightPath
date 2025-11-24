/**
 * Centralized error handling utilities
 * Handles browser extension errors and other non-critical errors gracefully
 */

import { toast } from "sonner";
import { AppError, normalizeError } from "./error-types";

/**
 * Error types for categorization
 */
export type ErrorType = "auth" | "permission" | "network" | "validation" | "unknown";

/**
 * Extended AppError with type information
 */
export interface TypedAppError extends AppError {
  type: ErrorType;
}

/**
 * ErrorHandler class for centralized error handling
 */
export class ErrorHandler {
  /**
   * Handle error and notify user
   */
  static async handleAndNotify(
    error: unknown,
    context?: string,
    customMessage?: string
  ): Promise<TypedAppError> {
    const appError = normalizeError(error) as TypedAppError;

    // Determine error type
    appError.type = this.determineErrorType(error);

    // Show user-friendly notification
    const message = customMessage || appError.message || "An error occurred";
    toast.error(message);

    // Log error with context
    if (import.meta.env.DEV) {
      console.error(`[${context || "Error"}]`, error);
    }

    return appError;
  }

  /**
   * Check if error is of a specific type
   */
  static isType(error: TypedAppError, type: ErrorType): boolean {
    return error.type === type;
  }

  /**
   * Determine error type from error object
   */
  private static determineErrorType(error: unknown): ErrorType {
    if (typeof error === "object" && error !== null) {
      const errorObj = error as Record<string, unknown>;

      // Check for auth errors
      if (
        errorObj.message?.toString().toLowerCase().includes("auth") ||
        errorObj.message?.toString().toLowerCase().includes("unauthorized") ||
        errorObj.message?.toString().toLowerCase().includes("not authenticated") ||
        errorObj.code === "PGRST301" ||
        errorObj.status === 401
      ) {
        return "auth";
      }

      // Check for permission errors
      if (
        errorObj.code === "42501" ||
        errorObj.code === "PGRST301" ||
        errorObj.message?.toString().toLowerCase().includes("permission") ||
        errorObj.message?.toString().toLowerCase().includes("forbidden") ||
        errorObj.status === 403
      ) {
        return "permission";
      }

      // Check for network errors
      if (
        errorObj.status ||
        errorObj.statusText ||
        error instanceof TypeError && error.message.includes("fetch")
      ) {
        return "network";
      }

      // Check for validation errors
      if (
        errorObj.field ||
        errorObj.constraint ||
        errorObj.code === "23505" || // Unique violation
        errorObj.code === "23503"    // Foreign key violation
      ) {
        return "validation";
      }
    }

    return "unknown";
  }
}

// Export AppError type for convenience
export type { AppError } from "./error-types";

/**
 * Suppress errors from browser extensions (chrome-extension:// URLs)
 * These are not our code and should not break the app
 */
export function isBrowserExtensionError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;

  const errorStr = String(error);
  const stack = (error as Error)?.stack || '';

  return (
    errorStr.includes('chrome-extension://') ||
    errorStr.includes('moz-extension://') ||
    errorStr.includes('safari-extension://') ||
    stack.includes('chrome-extension://') ||
    stack.includes('moz-extension://') ||
    stack.includes('safari-extension://')
  );
}

/**
 * Suppress errors from content scripts (browser extensions)
 */
export function isContentScriptError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;

  const errorStr = String(error);
  const stack = (error as Error)?.stack || '';

  return (
    errorStr.includes('contentScript') ||
    errorStr.includes('content-script') ||
    stack.includes('contentScript') ||
    stack.includes('content-script')
  );
}

/**
 * Check if an error should be ignored (browser extension, etc.)
 */
export function shouldIgnoreError(error: unknown): boolean {
  return isBrowserExtensionError(error) || isContentScriptError(error);
}

/**
 * Safe error logging - filters out browser extension errors
 */
export function safeLogError(error: unknown, context?: string): void {
  if (shouldIgnoreError(error)) {
    // Silently ignore browser extension errors
    return;
  }

  // Use production logger for real errors
  import("@/lib/production-logger").then(({ prodConsole }) => {
    if (context) {
      prodConsole.error(`[${context}]`, error);
    } else {
      prodConsole.error(error);
    }
  }).catch(() => {
    // Silently fail - don't use console.error as fallback to avoid noise
    // Production logger should always be available
  });
}

/**
 * Check if an error source is from a browser extension
 */
function isExtensionSource(source: string | undefined | null): boolean {
  if (!source) return false;
  return (
    source.includes('chrome-extension://') ||
    source.includes('moz-extension://') ||
    source.includes('safari-extension://') ||
    source.includes('contentScript') ||
    source.includes('content-script')
  );
}

/**
 * Global error handler for unhandled errors
 */
export function setupGlobalErrorHandlers(): void {
  // Handle unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    const error = event.reason;
    const errorMessage = String(error || '');
    const errorStack = error instanceof Error ? error.stack : '';

    // Check if error is from browser extension
    if (
      shouldIgnoreError(error) ||
      errorMessage.includes('chrome-extension://') ||
      errorMessage.includes('moz-extension://') ||
      errorMessage.includes('safari-extension://') ||
      errorMessage.includes('contentScript') ||
      errorMessage.includes('No resume URL') || // Specific to LinkedIn extension
      errorStack?.includes('chrome-extension://') ||
      errorStack?.includes('contentScript')
    ) {
      event.preventDefault(); // Suppress browser extension errors
      return;
    }
    // Let other errors bubble up normally
  }, true); // Use capture phase

  // Handle general errors (including network errors)
  window.addEventListener('error', (event) => {
    const error = event.error || event.message;
    const errorMessage = String(error || event.message || '');
    const errorSource = event.filename || '';
    const errorStack = error instanceof Error ? error.stack : '';

    // Check if error is from browser extension
    if (
      shouldIgnoreError(error) ||
      isExtensionSource(errorSource) ||
      errorMessage.includes('chrome-extension://') ||
      errorMessage.includes('moz-extension://') ||
      errorMessage.includes('safari-extension://') ||
      errorMessage.includes('contentScript') ||
      errorMessage.includes('ERR_FILE_NOT_FOUND') ||
      errorStack?.includes('chrome-extension://') ||
      errorStack?.includes('contentScript') ||
      // Network errors from extensions
      (errorMessage.includes('ERR_FILE_NOT_FOUND') && isExtensionSource(errorSource))
    ) {
      event.preventDefault(); // Suppress browser extension errors
      return;
    }
    // Let other errors bubble up normally
  }, true); // Use capture phase to catch errors early

  // Override console.error to filter extension errors (optional, more aggressive)
  // Note: This only affects console.error calls, not network errors logged by browser
  // Wrap in try-catch to prevent errors in the override from blocking execution
  try {
    const originalConsoleError = console.error;
    console.error = (...args: unknown[]) => {
      try {
        const message = args.map(arg => String(arg)).join(' ');
        if (
          message.includes('chrome-extension://') ||
          message.includes('moz-extension://') ||
          message.includes('safari-extension://') ||
          message.includes('contentScript') ||
          message.includes('ERR_FILE_NOT_FOUND') ||
          message.includes('No resume URL')
        ) {
          // Silently ignore browser extension errors
          return;
        }
        // Call original console.error for real errors
        originalConsoleError.apply(console, args);
      } catch (error) {
        // If override fails, fall back to original console.error
        // This prevents the override from blocking execution
        try {
          originalConsoleError.apply(console, args);
        } catch {
          // Silently fail if even the original fails
        }
      }
    };
  } catch (error) {
    // Silently fail if console.error override setup fails
    // This prevents blocking app initialization
  }
}
