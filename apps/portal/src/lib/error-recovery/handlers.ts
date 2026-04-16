import { toast } from "sonner";
import { handleSupabaseError } from "../offlineMode";
import type { RetryOptions } from "./types";
import {
  isRecoverableError,
  isNetworkFailureError,
} from "./classifiers";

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
