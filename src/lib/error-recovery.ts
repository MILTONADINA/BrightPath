/**
 * Error Recovery System
 * Handles error recovery strategies for different error types
 */

import { toast } from "sonner";
import { getErrorMessage } from "./error-utils";
import { handleSupabaseError } from "./offlineMode";

export interface RetryOptions {
  maxRetries?: number;
  retryDelay?: number;
  exponentialBackoff?: boolean;
  onRetry?: (attempt: number) => void;
}

export interface ErrorRecoveryStrategy {
  canRecover: (error: unknown) => boolean;
  recover: (error: unknown, options?: RetryOptions) => Promise<unknown>;
  shouldRetry: (error: unknown, attempt: number, maxRetries: number) => boolean;
}

/**
 * Check if error is recoverable (transient)
 */
export function isRecoverableError(error: unknown): boolean {
  const message = getErrorMessage(error).toLowerCase();
  const code = (error as { code?: string })?.code;

  // Network errors are recoverable
  if (
    message.includes("network") ||
    message.includes("fetch") ||
    message.includes("connection") ||
    message.includes("timeout") ||
    code === "ECONNREFUSED" ||
    code === "ETIMEDOUT" ||
    !navigator.onLine
  ) {
    return true;
  }

  // Rate limit errors are recoverable after delay
  if (message.includes("rate limit") || message.includes("too many requests") || code === "429") {
    return true;
  }

  // Server errors (5xx) are potentially recoverable
  if (code === "500" || code === "502" || code === "503" || code === "504") {
    return true;
  }

  return false;
}

/**
 * Check if error is a quota exceeded error
 */
export function isQuotaExceededError(error: unknown): boolean {
  const message = getErrorMessage(error).toLowerCase();
  return (
    message.includes("quota") ||
    message.includes("limit") ||
    message.includes("exceeded") ||
    message.includes("reached") ||
    (error as { code?: string })?.code === "QUOTA_EXCEEDED"
  );
}

/**
 * Check if error is a payment timeout
 */
export function isPaymentTimeoutError(error: unknown): boolean {
  const message = getErrorMessage(error).toLowerCase();
  return (
    (message.includes("payment") && message.includes("timeout")) ||
    message.includes("payment_timeout") ||
    (error as { code?: string })?.code === "PAYMENT_TIMEOUT"
  );
}

/**
 * Check if error is a network failure
 */
export function isNetworkFailureError(error: unknown): boolean {
  const message = getErrorMessage(error).toLowerCase();
  const code = (error as { code?: string })?.code;

  return (
    message.includes("network") ||
    message.includes("fetch") ||
    message.includes("connection") ||
    message.includes("failed to fetch") ||
    code === "ECONNREFUSED" ||
    code === "ETIMEDOUT" ||
    code === "ENOTFOUND" ||
    !navigator.onLine
  );
}

/**
 * Retry function with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    maxRetries = 3,
    retryDelay = 1000,
    exponentialBackoff = true,
    onRetry,
  } = options;

  let lastError: unknown;
  let delay = retryDelay;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      // Don't retry if it's the last attempt or error is not recoverable
      if (attempt === maxRetries || !isRecoverableError(error)) {
        throw error;
      }

      // Notify about retry
      if (onRetry) {
        onRetry(attempt + 1);
      }

      // Wait before retrying
      await new Promise((resolve) => setTimeout(resolve, delay));

      // Exponential backoff
      if (exponentialBackoff) {
        delay *= 2;
      }
    }
  }

  throw lastError;
}

/**
 * Handle quota exceeded error with user-friendly message
 */
export function handleQuotaExceeded(
  _error: unknown,
  featureName?: string
): void {
  const message = featureName
    ? `You've reached your ${featureName} limit. Upgrade your plan to continue.`
    : "You've reached your plan's limit for this feature. Upgrade your plan to continue.";

  toast.error(message, {
    action: {
      label: "Upgrade Plan",
      onClick: () => {
        window.location.href = "/settings/billing";
      },
    },
    duration: 10000,
  });
}

/**
 * Handle payment timeout with recovery options
 */
export function handlePaymentTimeout(
  _error: unknown,
  transactionId?: string
): void {
  toast.error("Payment request timed out. Please check your phone or try again.", {
    action: transactionId
      ? {
          label: "Check Status",
          onClick: () => {
            // Navigate to payment status page
            window.location.href = `/payments/${transactionId}`;
          },
        }
      : undefined,
    duration: 15000,
  });
}

/**
 * Handle network failure with offline mode detection
 */
export function handleNetworkFailure(error: unknown): boolean {
  // Check if it's a network error
  if (!isNetworkFailureError(error)) {
    return false;
  }

  // Enable offline mode if applicable
  const handled = handleSupabaseError(error);
  if (handled) {
    toast.warning("You're offline. Some features may be limited.", {
      duration: 5000,
    });
    return true;
  }

  // Show retry option
  toast.error("Connection problem. Please check your internet and try again.", {
    action: {
      label: "Retry",
      onClick: () => {
        window.location.reload();
      },
    },
    duration: 10000,
  });

  return true;
}

/**
 * Comprehensive error recovery handler
 */
export async function recoverFromError<T>(
  error: unknown,
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  // Handle quota exceeded - no retry
  if (isQuotaExceededError(error)) {
    handleQuotaExceeded(error);
    throw error;
  }

  // Handle payment timeout - no automatic retry (user action required)
  if (isPaymentTimeoutError(error)) {
    handlePaymentTimeout(error);
    throw error;
  }

  // Handle network failure
  if (isNetworkFailureError(error)) {
    handleNetworkFailure(error);
    // Retry if recoverable
    if (isRecoverableError(error)) {
      return retryWithBackoff(fn, options);
    }
    throw error;
  }

  // For other recoverable errors, retry
  if (isRecoverableError(error)) {
    return retryWithBackoff(fn, options);
  }

  // Non-recoverable error
  throw error;
}

/**
 * Get recovery strategy for error
 */
export function getRecoveryStrategy(error: unknown): {
  canRetry: boolean;
  shouldShowRetry: boolean;
  message: string;
  action?: () => void;
} {
  if (isQuotaExceededError(error)) {
    return {
      canRetry: false,
      shouldShowRetry: false,
      message: "Limit reached. Upgrade your plan to continue.",
      action: () => {
        window.location.href = "/settings/billing";
      },
    };
  }

  if (isPaymentTimeoutError(error)) {
    return {
      canRetry: true,
      shouldShowRetry: true,
      message: "Payment timed out. Please try again or check your phone.",
    };
  }

  if (isNetworkFailureError(error)) {
    return {
      canRetry: true,
      shouldShowRetry: true,
      message: "Connection problem. Check your internet and try again.",
      action: () => {
        window.location.reload();
      },
    };
  }

  if (isRecoverableError(error)) {
    return {
      canRetry: true,
      shouldShowRetry: true,
      message: "Temporary issue. Please try again.",
    };
  }

  return {
    canRetry: false,
    shouldShowRetry: false,
    message: "An error occurred. Please contact support if it persists.",
  };
}

