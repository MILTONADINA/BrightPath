import type { RetryOptions } from "./types";
import {
  isRecoverableError,
  isQuotaExceededError,
  isPaymentTimeoutError,
  isNetworkFailureError,
} from "./classifiers";
import {
  retryWithBackoff,
  handleQuotaExceeded,
  handlePaymentTimeout,
  handleNetworkFailure,
} from "./handlers";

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
