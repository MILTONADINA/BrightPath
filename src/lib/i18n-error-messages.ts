/**
 * Internationalized Error Messages
 * Maps technical errors to translated, user-friendly messages
 */

import { useTranslation } from "react-i18next";

export interface TranslatedError {
  title: string;
  message: string;
  action?: string;
  actionLabel?: string;
}

/**
 * Get translated user-friendly error message
 * This function should be used in React components with useTranslation hook
 */
export function useTranslatedError() {
  const { t } = useTranslation();

  return (error: unknown, context?: string): TranslatedError => {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const lowerMessage = errorMessage.toLowerCase();
    const errorCode = (error as { code?: string })?.code;

    // Authentication errors
    if (lowerMessage.includes("invalid login") || lowerMessage.includes("invalid credentials") ||
        lowerMessage.includes("wrong password") || lowerMessage.includes("incorrect password")) {
      return {
        title: t("errors.auth.incorrectCredentials"),
        message: t("errors.auth.incorrectCredentialsMessage"),
        action: "/auth",
        actionLabel: t("common.retry"),
      };
    }

    if (lowerMessage.includes("account locked") || lowerMessage.includes("too many attempts")) {
      return {
        title: t("errors.auth.accountLocked"),
        message: t("errors.auth.accountLockedMessage"),
        action: "/support",
        actionLabel: t("common.retry"),
      };
    }

    if (lowerMessage.includes("email already exists") || lowerMessage.includes("user already registered")) {
      return {
        title: t("errors.auth.emailExists"),
        message: t("errors.auth.emailExistsMessage"),
        action: "/auth",
        actionLabel: t("common.login"),
      };
    }

    if (lowerMessage.includes("session") && (lowerMessage.includes("expired") || lowerMessage.includes("invalid"))) {
      return {
        title: t("errors.auth.sessionExpired"),
        message: t("errors.auth.sessionExpiredMessage"),
        action: "/auth",
        actionLabel: t("common.login"),
      };
    }

    // Network errors
    if (lowerMessage.includes("network") || lowerMessage.includes("fetch") ||
        lowerMessage.includes("connection") || lowerMessage.includes("timeout") ||
        lowerMessage.includes("failed to fetch") || lowerMessage.includes("networkerror") ||
        errorCode === "ECONNREFUSED" || errorCode === "ETIMEDOUT" || errorCode === "ENOTFOUND" ||
        !navigator.onLine) {
      return {
        title: navigator.onLine ? t("errors.network.connectionProblem") : t("errors.network.offline"),
        message: navigator.onLine ? t("errors.network.connectionProblemMessage") : t("errors.network.offlineMessage"),
        action: "retry",
        actionLabel: t("common.retry"),
      };
    }

    // Payment errors
    if (lowerMessage.includes("payment") && (lowerMessage.includes("timeout") || lowerMessage.includes("timed out")) ||
        errorCode === "PAYMENT_TIMEOUT") {
      return {
        title: t("errors.payment.timeout"),
        message: t("errors.payment.timeoutMessage"),
        action: "retry",
        actionLabel: t("common.retry"),
      };
    }

    if (lowerMessage.includes("insufficient funds") || lowerMessage.includes("balance too low")) {
      return {
        title: t("errors.payment.insufficientFunds"),
        message: t("errors.payment.insufficientFundsMessage"),
        action: "retry",
        actionLabel: t("common.retry"),
      };
    }

    if (lowerMessage.includes("payment provider") || lowerMessage.includes("payment system") ||
        lowerMessage.includes("mpesa") && lowerMessage.includes("unavailable")) {
      return {
        title: t("errors.payment.serviceUnavailable"),
        message: t("errors.payment.serviceUnavailableMessage"),
        action: "retry",
        actionLabel: t("common.retry"),
      };
    }

    if (lowerMessage.includes("payment") && lowerMessage.includes("not configured")) {
      return {
        title: t("errors.payment.notConfigured"),
        message: t("errors.payment.notConfiguredMessage"),
        action: "/settings/integrations",
        actionLabel: t("settings.integrations"),
      };
    }

    // Quota/limit errors
    if (lowerMessage.includes("quota") || lowerMessage.includes("limit") ||
        lowerMessage.includes("exceeded") || lowerMessage.includes("reached") ||
        errorCode === "QUOTA_EXCEEDED") {
      const featureMatch = lowerMessage.match(/(sms|email|whatsapp|students|staff|storage)/i);
      const feature = featureMatch ? featureMatch[1] : "this feature";

      if (lowerMessage.includes("sms")) {
        return {
          title: t("errors.quota.smsLimit"),
          message: t("errors.quota.smsLimitMessage"),
          action: "/settings/billing",
          actionLabel: t("settings.billing"),
        };
      }

      return {
        title: t("errors.quota.limitReached"),
        message: t("errors.quota.limitReachedMessage", { feature }),
        action: "/settings/billing",
        actionLabel: t("settings.billing"),
      };
    }

    // File/upload errors
    if (lowerMessage.includes("file too large") || lowerMessage.includes("size limit")) {
      return {
        title: t("errors.file.tooLarge"),
        message: t("errors.file.tooLargeMessage"),
        action: "/settings/billing",
        actionLabel: t("settings.billing"),
      };
    }

    if (lowerMessage.includes("invalid format") || lowerMessage.includes("incorrect format") ||
        lowerMessage.includes("not a valid")) {
      return {
        title: t("errors.file.invalidFormat"),
        message: t("errors.file.invalidFormatMessage"),
        action: "download-template",
        actionLabel: t("common.download"),
      };
    }

    if (lowerMessage.includes("timeout") && (context?.includes("upload") || context?.includes("import"))) {
      return {
        title: t("errors.file.uploadTimeout"),
        message: t("errors.file.uploadTimeoutMessage"),
        action: "retry",
        actionLabel: t("common.retry"),
      };
    }

    // Data/validation errors
    if (lowerMessage.includes("not found") || lowerMessage.includes("does not exist")) {
      if (context?.includes("invoice")) {
        return {
          title: t("errors.data.invoiceNotFound"),
          message: t("errors.data.invoiceNotFoundMessage"),
          action: "/finance/invoices",
          actionLabel: t("fees.title"),
        };
      }
      if (context?.includes("student")) {
        return {
          title: t("errors.data.studentNotFound"),
          message: t("errors.data.studentNotFoundMessage"),
          action: "/students",
          actionLabel: t("students.title"),
        };
      }
      return {
        title: t("errors.data.notFound"),
        message: t("errors.data.notFoundMessage"),
        action: "back",
        actionLabel: t("common.back"),
      };
    }

    if (lowerMessage.includes("duplicate") || lowerMessage.includes("already exists")) {
      return {
        title: t("errors.data.duplicate"),
        message: t("errors.data.duplicateMessage"),
        action: "retry",
        actionLabel: t("common.retry"),
      };
    }

    // Permission/access errors
    if (lowerMessage.includes("permission") || lowerMessage.includes("unauthorized") ||
        lowerMessage.includes("forbidden") || lowerMessage.includes("access denied")) {
      return {
        title: t("errors.permission.accessDenied"),
        message: t("errors.permission.accessDeniedMessage"),
        action: "/dashboard",
        actionLabel: t("dashboard.title"),
      };
    }

    // Database/server errors
    if (lowerMessage.includes("database") || lowerMessage.includes("server error") ||
        lowerMessage.includes("500") || lowerMessage.includes("internal server")) {
      return {
        title: t("errors.server.unavailable"),
        message: t("errors.server.unavailableMessage"),
        action: "retry",
        actionLabel: t("common.retry"),
      };
    }

    if (lowerMessage.includes("maintenance") || lowerMessage.includes("scheduled maintenance")) {
      return {
        title: t("errors.server.maintenance"),
        message: t("errors.server.maintenanceMessage"),
        action: "refresh",
        actionLabel: t("common.refresh"),
      };
    }

    // Rate limiting errors
    if (lowerMessage.includes("rate limit") || lowerMessage.includes("too many requests") ||
        errorCode === "429" || errorCode === "RATE_LIMIT_EXCEEDED") {
      const resetMatch = lowerMessage.match(/reset.*?(\d+)\s*(?:seconds?|minutes?|hours?)/i);
      const resetTime = resetMatch ? resetMatch[1] : "a few";

      return {
        title: t("errors.rateLimit.tooManyRequests"),
        message: t("errors.rateLimit.tooManyRequestsMessage", { time: resetTime }),
        action: "retry",
        actionLabel: t("common.retry"),
      };
    }

    // Storage/quota errors
    if (lowerMessage.includes("storage") && (lowerMessage.includes("full") || lowerMessage.includes("quota"))) {
      return {
        title: t("errors.storage.limitReached"),
        message: t("errors.storage.limitReachedMessage"),
        action: "/settings/billing",
        actionLabel: t("settings.billing"),
      };
    }

    // Generic fallback
    return {
      title: t("errors.generic"),
      message: t("errors.genericMessage"),
      action: "/support",
      actionLabel: t("common.retry"),
    };
  };
}

/**
 * Format error for display in UI (non-hook version for use outside components)
 * Uses the default language from i18n instance
 */
export function formatTranslatedError(error: unknown, context?: string, t?: (key: string, options?: Record<string, unknown>) => string): TranslatedError {
  if (!t) {
    // Fallback to English if translation function not provided
    return {
      title: "Error",
      message: error instanceof Error ? error.message : String(error),
    };
  }

  const errorMessage = error instanceof Error ? error.message : String(error);
  const lowerMessage = errorMessage.toLowerCase();
  const _errorCode = (error as { code?: string })?.code;

  // Use the same logic as useTranslatedError but with provided t function
  // This is a simplified version - full implementation would mirror useTranslatedError
  if (lowerMessage.includes("network") || !navigator.onLine) {
    return {
      title: navigator.onLine ? t("errors.network.connectionProblem") : t("errors.network.offline"),
      message: navigator.onLine ? t("errors.network.connectionProblemMessage") : t("errors.network.offlineMessage"),
      action: "retry",
      actionLabel: t("common.retry"),
    };
  }

  return {
    title: t("errors.generic"),
    message: t("errors.genericMessage"),
  };
}

