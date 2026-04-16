import { getErrorMessage } from "../error-utils";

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
