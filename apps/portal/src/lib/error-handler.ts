/**
 * Centralized error handling utilities
 * Handles browser extension errors and other non-critical errors gracefully
 */

import { toast } from "sonner";
import { AppError, normalizeError } from "./error-types";

/**
 * Error types for categorization
 */
export type ErrorType =
  | "auth"
  | "permission"
  | "network"
  | "validation"
  | "unknown";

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

    // Show user-friendly notification with improved messages
    let message = customMessage || appError.message || "An error occurred";

    // Convert technical error messages to user-friendly ones
    if (!customMessage) {
      message = this.makeUserFriendly(message, appError.type);
    }

    toast.error(message);

    // Log error with context using production logger
    import("@/lib/production-logger")
      .then(({ prodConsole }) => {
        prodConsole.error(`[${context || "Error"}]`, error);
      })
      .catch(() => {
        // Silent fallback - should never happen
      });

    return appError;
  }

  /**
   * Check if error is of a specific type
   */
  static isType(error: TypedAppError, type: ErrorType): boolean {
    return error.type === type;
  }

  /**
   * Convert technical error messages to user-friendly ones
   */
  private static makeUserFriendly(message: string, type: ErrorType): string {
    // Network errors
    if (
      type === "network" ||
      message.includes("fetch") ||
      message.includes("network")
    ) {
      return "We couldn't connect to the server. Please check your internet connection and try again.";
    }

    // Auth errors
    if (
      type === "auth" ||
      message.includes("auth") ||
      message.includes("unauthorized")
    ) {
      return "Your session has expired. Please sign in again.";
    }

    // Permission errors
    if (
      type === "permission" ||
      message.includes("permission") ||
      message.includes("forbidden")
    ) {
      return "You don't have permission to perform this action. Contact your administrator if you need access.";
    }

    // Database/technical errors
    if (
      message.includes("PGRST") ||
      message.includes("database") ||
      message.includes("SQL")
    ) {
      return "Something went wrong. Please try again, or contact support if the problem persists.";
    }

    // Validation errors
    if (
      type === "validation" ||
      message.includes("constraint") ||
      message.includes("violation")
    ) {
      if (message.includes("unique") || message.includes("duplicate")) {
        return "This record already exists. Please check your input and try again.";
      }
      return "Please check your input and try again.";
    }

    // Quota/limit errors
    if (
      message.includes("quota") ||
      message.includes("limit") ||
      message.includes("exceeded")
    ) {
      return message; // Keep quota messages as they're already user-friendly
    }

    // Payment errors
    if (message.includes("payment") || message.includes("transaction")) {
      if (message.includes("failed") || message.includes("declined")) {
        return "Your payment couldn't be completed. If you were charged, contact support with your transaction code.";
      }
      return "There was a problem processing your payment. Please try again or use a different payment method.";
    }

    // Return original message if no conversion needed
    return message;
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
        errorObj.message
          ?.toString()
          .toLowerCase()
          .includes("not authenticated") ||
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
        (error instanceof TypeError && error.message.includes("fetch"))
      ) {
        return "network";
      }

      // Check for validation errors
      if (
        errorObj.field ||
        errorObj.constraint ||
        errorObj.code === "23505" || // Unique violation
        errorObj.code === "23503" // Foreign key violation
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
  if (typeof error !== "object" || error === null) return false;

  const errorStr = String(error);
  const stack = (error as Error)?.stack || "";

  return (
    errorStr.includes("chrome-extension://") ||
    errorStr.includes("moz-extension://") ||
    errorStr.includes("safari-extension://") ||
    stack.includes("chrome-extension://") ||
    stack.includes("moz-extension://") ||
    stack.includes("safari-extension://")
  );
}

/**
 * Suppress errors from content scripts (browser extensions)
 */
export function isContentScriptError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;

  const errorStr = String(error);
  const stack = (error as Error)?.stack || "";

  return (
    errorStr.includes("contentScript") ||
    errorStr.includes("content-script") ||
    stack.includes("contentScript") ||
    stack.includes("content-script")
  );
}

/**
 * Check if an error should be ignored (browser extension, harmless browser warnings, etc.)
 */
export function shouldIgnoreError(error: unknown): boolean {
  // Check for browser extension errors
  if (isBrowserExtensionError(error) || isContentScriptError(error)) {
    return true;
  }

  // Check for harmless browser warnings
  if (typeof error === "object" && error !== null) {
    const message = (error as Error)?.message || String(error);
    const errorName = (error as Error)?.name || "";

    // ResizeObserver loop errors are harmless - they occur when callbacks can't keep up
    // This is a browser performance optimization, not a real error
    if (message.includes("ResizeObserver loop")) {
      return true;
    }

    // ZodError - These are form validation errors from react-hook-form
    // They are expected during form input and should not be reported as errors
    if (
      errorName === "ZodError" ||
      message.includes("ZodError") ||
      (error as { issues?: unknown[] })?.issues !== undefined
    ) {
      return true;
    }
  }

  return false;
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
  import("@/lib/production-logger")
    .then(({ prodConsole }) => {
      if (context) {
        prodConsole.error(`[${context}]`, error);
      } else {
        prodConsole.error(error);
      }
    })
    .catch(() => {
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
    source.includes("chrome-extension://") ||
    source.includes("moz-extension://") ||
    source.includes("safari-extension://") ||
    source.includes("contentScript") ||
    source.includes("content-script")
  );
}

/**
 * Global error handler for unhandled errors
 */
let globalErrorHandlersSetUp = false;
export function setupGlobalErrorHandlers(): void {
  // Idempotency guard: only register listeners once
  if (globalErrorHandlersSetUp) return;
  globalErrorHandlersSetUp = true;

  // Handle unhandled promise rejections
  window.addEventListener(
    "unhandledrejection",
    (event) => {
      const error = event.reason;
      const errorMessage = String(error || "");
      const errorStack = error instanceof Error ? error.stack : "";

      // Check if error is from browser extension or should be ignored
      if (
        shouldIgnoreError(error) ||
        errorMessage.includes("chrome-extension://") ||
        errorMessage.includes("moz-extension://") ||
        errorMessage.includes("safari-extension://") ||
        errorMessage.includes("contentScript") ||
        errorMessage.includes("No resume URL") || // Specific to LinkedIn extension
        (errorStack || "").includes("chrome-extension://") ||
        (errorStack || "").includes("contentScript")
      ) {
        event.preventDefault(); // Suppress browser extension errors
        return;
      }
      // Let other errors bubble up normally
    },
    true
  ); // Use capture phase

  // Handle general errors (including network errors)
  window.addEventListener(
    "error",
    (event) => {
      const error = event.error || event.message;
      const errorMessage = String(error || event.message || "");
      const errorSource = event.filename || "";
      const errorStack = error instanceof Error ? error.stack : "";

      // Check if error is from browser extension
      if (
        shouldIgnoreError(error) ||
        isExtensionSource(errorSource) ||
        errorMessage.includes("chrome-extension://") ||
        errorMessage.includes("moz-extension://") ||
        errorMessage.includes("safari-extension://") ||
        errorMessage.includes("contentScript") ||
        errorMessage.includes("ERR_FILE_NOT_FOUND") ||
        (errorStack || "").includes("chrome-extension://") ||
        (errorStack || "").includes("contentScript") ||
        // Network errors from extensions
        (errorMessage.includes("ERR_FILE_NOT_FOUND") &&
          isExtensionSource(errorSource))
      ) {
        event.preventDefault(); // Suppress browser extension errors
        return;
      }
      // Let other errors bubble up normally
    },
    true
  ); // Use capture phase to catch errors early

  // Override console.error to filter extension errors (optional, more aggressive)
  // Note: This only affects console.error calls, not network errors logged by browser
  // Wrap in try-catch to prevent errors in the override from blocking execution
  try {
    const originalConsoleError = console.error;
    console.error = (...args: unknown[]) => {
      try {
        const message = args.map((arg) => String(arg)).join(" ");
        if (
          message.includes("chrome-extension://") ||
          message.includes("moz-extension://") ||
          message.includes("safari-extension://") ||
          message.includes("contentScript") ||
          message.includes("ERR_FILE_NOT_FOUND") ||
          message.includes("No resume URL") ||
          message.includes("ResizeObserver loop")
        ) {
          // Silently ignore browser extension and harmless browser errors
          return;
        }
        // Call original console.error for real errors
        originalConsoleError.apply(console, args);
      } catch {
        // If override fails, fall back to original console.error
        // This prevents the override from blocking execution
        try {
          originalConsoleError.apply(console, args);
        } catch {
          // Silently fail if even the original fails
        }
      }
    };
  } catch {
    // Silently fail if console.error override setup fails
    // This prevents blocking app initialization
  }
}
