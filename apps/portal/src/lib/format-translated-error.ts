import type { TranslatedError } from "./i18n-error-messages";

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
