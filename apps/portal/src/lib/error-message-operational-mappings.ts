import type { UserFriendlyError } from "./error-messages";

export function matchOperationalError(
  lowerMessage: string,
  errorCode: string | undefined,
  context?: string,
): UserFriendlyError | undefined {
  // Race condition errors (concurrent modification)
  if (
    lowerMessage.includes("concurrent") ||
    lowerMessage.includes("race condition") ||
    lowerMessage.includes("was modified") ||
    lowerMessage.includes("stale data") ||
    errorCode === "23505" ||
    errorCode === "CONCURRENT_MODIFICATION"
  ) {
    return {
      title: "Data was updated",
      message:
        "This information was changed by someone else while you were editing. Please refresh the page and try again.",
      action: "refresh",
      actionLabel: "Refresh Page",
    };
  }

  // Partial failure errors (bulk operations)
  if (
    lowerMessage.includes("partial") &&
    (lowerMessage.includes("success") || lowerMessage.includes("failed"))
  ) {
    const successMatch = lowerMessage.match(
      /(\d+)\s*(?:rows?|items?|records?)\s*(?:were|was)\s*(?:created|saved|imported)/i,
    );
    const failedMatch = lowerMessage.match(
      /(\d+)\s*(?:rows?|items?|records?)\s*(?:failed|errors?)/i,
    );

    if (successMatch && failedMatch) {
      return {
        title: "Partial success",
        message: `Some items were processed successfully (${successMatch[1]}), but ${failedMatch[1]} failed. Please review the errors and try again for the failed items.`,
        action: "retry",
        actionLabel: "Review Errors",
      };
    }
  }

  // Timeout errors (more specific)
  if (
    lowerMessage.includes("timeout") ||
    lowerMessage.includes("timed out") ||
    errorCode === "ETIMEDOUT" ||
    errorCode === "TIMEOUT"
  ) {
    if (context?.includes("payment")) {
      return {
        title: "Payment timed out",
        message:
          "Your payment request took too long to process. Please check your phone for the payment prompt, or try again. If you were charged, contact support with your transaction code.",
        action: "retry",
        actionLabel: "Try Again",
      };
    }
    if (context?.includes("upload") || context?.includes("import")) {
      return {
        title: "Upload timed out",
        message:
          "Your file upload took too long. The file might be too large, or your connection is slow. Please try a smaller file or check your internet connection.",
        action: "retry",
        actionLabel: "Try Again",
      };
    }
    return {
      title: "Request timed out",
      message:
        "The request took too long to complete. This might be due to a slow connection or server load. Please try again.",
      action: "retry",
      actionLabel: "Try Again",
    };
  }

  // Rate limiting errors
  if (
    lowerMessage.includes("rate limit") ||
    lowerMessage.includes("too many requests") ||
    errorCode === "429" ||
    errorCode === "RATE_LIMIT_EXCEEDED"
  ) {
    const resetMatch = lowerMessage.match(
      /reset.*?(\d+)\s*(?:seconds?|minutes?|hours?)/i,
    );
    const resetTime = resetMatch ? resetMatch[1] : "a few";

    return {
      title: "Too many requests",
      message: `You've made too many requests. Please wait ${resetTime} before trying again.`,
      action: "retry",
      actionLabel: "Wait and Retry",
    };
  }

  // Database constraint errors (more specific)
  if (
    errorCode === "23503" ||
    lowerMessage.includes("foreign key constraint")
  ) {
    return {
      title: "Cannot delete this item",
      message:
        "This item cannot be removed because it's being used elsewhere in the system. Please remove all references first.",
      action: "back",
      actionLabel: "Go Back",
    };
  }

  if (
    errorCode === "23505" ||
    lowerMessage.includes("unique constraint") ||
    lowerMessage.includes("duplicate key")
  ) {
    return {
      title: "Duplicate entry",
      message:
        "This item already exists. Please use a different value or check your existing records.",
      action: "retry",
      actionLabel: "Try Again",
    };
  }

  // Storage/quota errors
  if (
    lowerMessage.includes("storage") &&
    (lowerMessage.includes("full") || lowerMessage.includes("quota"))
  ) {
    return {
      title: "Storage limit reached",
      message:
        "You've reached your storage limit. Please delete some files or upgrade your plan to continue uploading.",
      action: "/settings/billing",
      actionLabel: "Upgrade Plan",
    };
  }

  // Session/authentication expiry
  if (
    lowerMessage.includes("session") &&
    (lowerMessage.includes("expired") || lowerMessage.includes("invalid"))
  ) {
    return {
      title: "Session expired",
      message:
        "Your session has expired for security reasons. Please sign in again to continue.",
      action: "/auth",
      actionLabel: "Sign In",
    };
  }
  return undefined;
}
