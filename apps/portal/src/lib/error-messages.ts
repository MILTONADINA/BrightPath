/**
 * User-Friendly Error Messages
 * Maps technical errors to clear, actionable messages for users
 * Following the spec: No technical jargon, clear explanations, actionable guidance
 */

export interface UserFriendlyError {
  title: string;
  message: string;
  action?: string;
  actionLabel?: string;
}

/**
 * Map technical error messages to user-friendly ones
 */
export function getUserFriendlyError(error: unknown, context?: string): UserFriendlyError {
  const errorMessage = error instanceof Error ? error.message : String(error);
  const lowerMessage = errorMessage.toLowerCase();

  // Authentication errors
  if (lowerMessage.includes("invalid login") || lowerMessage.includes("invalid credentials") ||
      lowerMessage.includes("wrong password") || lowerMessage.includes("incorrect password")) {
    return {
      title: "Incorrect email or password",
      message: "The email or password you entered is incorrect. Please try again.",
      action: "/auth",
      actionLabel: "Try logging in again",
    };
  }

  if (lowerMessage.includes("account locked") || lowerMessage.includes("too many attempts")) {
    return {
      title: "Account temporarily locked",
      message: "Your account has been temporarily locked for security reasons. Please try again in 15 minutes or contact support if you need immediate assistance.",
      action: "/support",
      actionLabel: "Contact Support",
    };
  }

  if (lowerMessage.includes("email already exists") || lowerMessage.includes("user already registered")) {
    return {
      title: "Email already registered",
      message: "This email is already registered. Try logging in instead, or use a different email address.",
      action: "/auth",
      actionLabel: "Log In",
    };
  }

  // Network errors
  const errorCode = (error as { code?: string })?.code;
  if (lowerMessage.includes("network") || lowerMessage.includes("fetch") ||
      lowerMessage.includes("connection") || lowerMessage.includes("timeout") ||
      lowerMessage.includes("failed to fetch") || lowerMessage.includes("networkerror") ||
      errorCode === "ECONNREFUSED" || errorCode === "ETIMEDOUT" || errorCode === "ENOTFOUND" ||
      !navigator.onLine) {
    return {
      title: "Connection problem",
      message: navigator.onLine
        ? "We couldn't connect to our servers. Please check your internet connection and try again."
        : "You're currently offline. Please check your internet connection and try again.",
      action: "retry",
      actionLabel: "Retry",
    };
  }

  // Payment errors
  if (lowerMessage.includes("payment") && (lowerMessage.includes("timeout") || lowerMessage.includes("timed out")) ||
      (error as { code?: string })?.code === "PAYMENT_TIMEOUT") {
    return {
      title: "Payment timed out",
      message: "Your payment request timed out. Please check your phone for the payment prompt, or try again. If you were charged, contact support with your transaction code.",
      action: "retry",
      actionLabel: "Try Again",
    };
  }

  if (lowerMessage.includes("insufficient funds") || lowerMessage.includes("balance too low")) {
    return {
      title: "Insufficient funds",
      message: "Payment failed because there aren't enough funds in your account. Please top up and try again.",
      action: "retry",
      actionLabel: "Try Again",
    };
  }

  if (lowerMessage.includes("payment provider") || lowerMessage.includes("payment system") ||
      lowerMessage.includes("mpesa") && lowerMessage.includes("unavailable")) {
    return {
      title: "Payment service unavailable",
      message: "Our payment system is temporarily unavailable. Please try again in a few minutes, or pay directly at the school office. We apologize for the inconvenience.",
      action: "retry",
      actionLabel: "Retry Payment",
    };
  }

  // Quota/limit errors
  if (lowerMessage.includes("quota") || lowerMessage.includes("limit") ||
      lowerMessage.includes("exceeded") || lowerMessage.includes("reached") ||
      (error as { code?: string })?.code === "QUOTA_EXCEEDED") {
    const featureMatch = lowerMessage.match(/(sms|email|whatsapp|students|staff|storage)/i);
    const feature = featureMatch ? featureMatch[1] : "this feature";

    return {
      title: "Limit reached",
      message: `You've reached your plan's limit for ${feature}. Upgrade your plan to continue, or wait until your quota resets.`,
      action: "/settings/billing",
      actionLabel: "Upgrade Plan",
    };
  }

  if (lowerMessage.includes("sms") && (lowerMessage.includes("limit") || lowerMessage.includes("quota"))) {
    return {
      title: "SMS limit reached",
      message: "You've used all your monthly SMS messages. Upgrade your plan for unlimited SMS, or use email instead (unlimited on your plan).",
      action: "/settings/billing",
      actionLabel: "Upgrade Plan",
    };
  }

  // File/upload errors
  if (lowerMessage.includes("file too large") || lowerMessage.includes("size limit")) {
    return {
      title: "File too large",
      message: "Your file is too large. Please split your data into smaller files and import in batches, or upgrade your plan for larger file support.",
      action: "/settings/billing",
      actionLabel: "Upgrade Plan",
    };
  }

  if (lowerMessage.includes("invalid format") || lowerMessage.includes("incorrect format") ||
      lowerMessage.includes("not a valid")) {
    return {
      title: "Invalid file format",
      message: "The file format is not supported. Please use our template or ensure your file matches the required format.",
      action: "download-template",
      actionLabel: "Download Template",
    };
  }

  // Data/validation errors
  if (lowerMessage.includes("not found") || lowerMessage.includes("does not exist")) {
    if (context?.includes("invoice")) {
      return {
        title: "Invoice not found",
        message: "We couldn't find this invoice. It may have been deleted or voided. Please contact the finance office for assistance.",
        action: "/finance/invoices",
        actionLabel: "View All Invoices",
      };
    }
    if (context?.includes("student")) {
      return {
        title: "Student not found",
        message: "We couldn't find this student. They may have been archived or transferred. Please contact the administration office.",
        action: "/students",
        actionLabel: "View All Students",
      };
    }
    return {
      title: "Item not found",
      message: "We couldn't find what you're looking for. It may have been removed or you may not have access to it.",
      action: "back",
      actionLabel: "Go Back",
    };
  }

  if (lowerMessage.includes("duplicate") || lowerMessage.includes("already exists")) {
    return {
      title: "Duplicate entry",
      message: "This item already exists in the system. Please check your records or contact support if you believe this is an error.",
      action: "retry",
      actionLabel: "Try Again",
    };
  }

  // Permission/access errors
  if (lowerMessage.includes("permission") || lowerMessage.includes("unauthorized") ||
      lowerMessage.includes("forbidden") || lowerMessage.includes("access denied")) {
    return {
      title: "Access denied",
      message: "You don't have permission to perform this action. If you believe this is an error, please contact your administrator.",
      action: "/dashboard",
      actionLabel: "Go to Dashboard",
    };
  }

  // Database/server errors
  if (lowerMessage.includes("database") || lowerMessage.includes("server error") ||
      lowerMessage.includes("500") || lowerMessage.includes("internal server")) {
    return {
      title: "Service temporarily unavailable",
      message: "Something went wrong on our end. We're working to fix it. Please try again in a few minutes.",
      action: "retry",
      actionLabel: "Try Again",
    };
  }

  // Maintenance mode
  if (lowerMessage.includes("maintenance") || lowerMessage.includes("scheduled maintenance")) {
    return {
      title: "Scheduled maintenance",
      message: "The system is currently undergoing scheduled maintenance. Some features may be temporarily unavailable. We expect to be back online shortly.",
      action: "refresh",
      actionLabel: "Refresh Page",
    };
  }

  // Integration errors
  if (lowerMessage.includes("integration") && lowerMessage.includes("not configured")) {
    return {
      title: "Integration not set up",
      message: "This integration hasn't been configured yet. Please set it up in Settings → Integrations to use this feature.",
      action: "/settings/integrations",
      actionLabel: "Configure Integration",
    };
  }

  if (lowerMessage.includes("mpesa") && lowerMessage.includes("credentials")) {
    return {
      title: "M-Pesa configuration error",
      message: "We couldn't connect to M-Pesa with the credentials you provided. Please double-check your Consumer Key and Secret, or contact M-Pesa support if you're sure they're correct.",
      action: "/settings/integrations",
      actionLabel: "Edit Credentials",
    };
  }

  // Race condition errors (concurrent modification)
  if (lowerMessage.includes("concurrent") || lowerMessage.includes("race condition") ||
      lowerMessage.includes("was modified") || lowerMessage.includes("stale data") ||
      errorCode === "23505" || errorCode === "CONCURRENT_MODIFICATION") {
    return {
      title: "Data was updated",
      message: "This information was changed by someone else while you were editing. Please refresh the page and try again.",
      action: "refresh",
      actionLabel: "Refresh Page",
    };
  }

  // Partial failure errors (bulk operations)
  if (lowerMessage.includes("partial") && (lowerMessage.includes("success") || lowerMessage.includes("failed"))) {
    const successMatch = lowerMessage.match(/(\d+)\s*(?:rows?|items?|records?)\s*(?:were|was)\s*(?:created|saved|imported)/i);
    const failedMatch = lowerMessage.match(/(\d+)\s*(?:rows?|items?|records?)\s*(?:failed|errors?)/i);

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
  if (lowerMessage.includes("timeout") || lowerMessage.includes("timed out") ||
      errorCode === "ETIMEDOUT" || errorCode === "TIMEOUT") {
    if (context?.includes("payment")) {
      return {
        title: "Payment timed out",
        message: "Your payment request took too long to process. Please check your phone for the payment prompt, or try again. If you were charged, contact support with your transaction code.",
        action: "retry",
        actionLabel: "Try Again",
      };
    }
    if (context?.includes("upload") || context?.includes("import")) {
      return {
        title: "Upload timed out",
        message: "Your file upload took too long. The file might be too large, or your connection is slow. Please try a smaller file or check your internet connection.",
        action: "retry",
        actionLabel: "Try Again",
      };
    }
    return {
      title: "Request timed out",
      message: "The request took too long to complete. This might be due to a slow connection or server load. Please try again.",
      action: "retry",
      actionLabel: "Try Again",
    };
  }

  // Rate limiting errors
  if (lowerMessage.includes("rate limit") || lowerMessage.includes("too many requests") ||
      errorCode === "429" || errorCode === "RATE_LIMIT_EXCEEDED") {
    const resetMatch = lowerMessage.match(/reset.*?(\d+)\s*(?:seconds?|minutes?|hours?)/i);
    const resetTime = resetMatch ? resetMatch[1] : "a few";

    return {
      title: "Too many requests",
      message: `You've made too many requests. Please wait ${resetTime} before trying again.`,
      action: "retry",
      actionLabel: "Wait and Retry",
    };
  }

  // Database constraint errors (more specific)
  if (errorCode === "23503" || lowerMessage.includes("foreign key constraint")) {
    return {
      title: "Cannot delete this item",
      message: "This item cannot be removed because it's being used elsewhere in the system. Please remove all references first.",
      action: "back",
      actionLabel: "Go Back",
    };
  }

  if (errorCode === "23505" || lowerMessage.includes("unique constraint") || lowerMessage.includes("duplicate key")) {
    return {
      title: "Duplicate entry",
      message: "This item already exists. Please use a different value or check your existing records.",
      action: "retry",
      actionLabel: "Try Again",
    };
  }

  // Storage/quota errors
  if (lowerMessage.includes("storage") && (lowerMessage.includes("full") || lowerMessage.includes("quota"))) {
    return {
      title: "Storage limit reached",
      message: "You've reached your storage limit. Please delete some files or upgrade your plan to continue uploading.",
      action: "/settings/billing",
      actionLabel: "Upgrade Plan",
    };
  }

  // Session/authentication expiry
  if (lowerMessage.includes("session") && (lowerMessage.includes("expired") || lowerMessage.includes("invalid"))) {
    return {
      title: "Session expired",
      message: "Your session has expired for security reasons. Please sign in again to continue.",
      action: "/auth",
      actionLabel: "Sign In",
    };
  }

  // Generic fallback
  return {
    title: "Something went wrong",
    message: "We encountered an unexpected error. Please try again, or contact support if the problem persists.",
    action: "/support",
    actionLabel: "Contact Support",
  };
}

/**
 * Get user-friendly error message for specific contexts
 */
export function getContextualError(context: string, error: unknown): UserFriendlyError {
  return getUserFriendlyError(error, context);
}

/**
 * Format error for display in UI
 */
export function formatErrorForDisplay(error: unknown, context?: string): string {
  const friendly = getUserFriendlyError(error, context);
  return friendly.message;
}

