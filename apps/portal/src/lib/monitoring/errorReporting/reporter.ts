/**
 * Enhanced Error Reporting and Monitoring
 * Integrates with external services for production error tracking
 */

import { prodConsole } from "@/lib/production-logger";
import { shouldIgnoreError } from "@/lib/error-handler";
import type { ErrorContext, PerformanceMetric } from "./types";

class ErrorReporter {
  private isInitialized = false;

  async initialize() {
    if (this.isInitialized) return;

    // Browser error-reporting SDKs are off (LB-26 / OWNER-TELEMETRY-001).
    // Errors are logged locally and sent to /logs/errors, which redacts email
    // addresses, bearer tokens, JWT-shaped strings and token-like query
    // parameters in metadata.url (INV-SEC-056) before it persists them. Query
    // keys outside that list, such as session=, are not redacted.
    this.isInitialized = true;
  }

  async reportError(error: Error, context?: ErrorContext): Promise<void> {
    try {
      // Always log locally first
      prodConsole.error("Error reported:", error, context);

      // Skip browser extension errors
      if (shouldIgnoreError(error)) {
        return;
      }

      // Log to database for audit trail
      await this.logErrorToDatabase(error, context);
    } catch (reportingError) {
      // Never let error reporting break the app
      prodConsole.error("Failed to report error:", reportingError);
    }
  }

  async reportPerformanceMetric(metric: PerformanceMetric): Promise<void> {
    try {
      // Log performance metrics locally in development
      if (import.meta.env.DEV) {
        prodConsole.log(
          `Performance: ${metric.name} = ${metric.value}${metric.unit}`,
          metric.tags
        );
      }
    } catch (error) {
      prodConsole.error("Failed to report performance metric:", error);
    }
  }

  async setUserContext(
    _userId: string,
    _tenantId?: string,
    _schoolId?: string
  ): Promise<void> {
    // No third-party user context is attached (LB-26 / OWNER-TELEMETRY-001).
  }

  private async logErrorToDatabase(
    error: Error,
    context?: ErrorContext
  ): Promise<void> {
    try {
      const { backendApi } = await import("@/lib/api/backendApi");

      await backendApi.post("/logs/errors", {
        tenant_id: context?.tenantId || null,
        user_id: context?.userId || null,
        error_type: error.name || "Error",
        message: error.message,
        stack_trace: error.stack || null,
        metadata: {
          severity: context?.severity || "medium",
          url:
            context?.url ||
            (typeof window !== "undefined" ? window.location.href : null),
          userAgent:
            context?.userAgent ||
            (typeof navigator !== "undefined" ? navigator.userAgent : null),
          timestamp: context?.timestamp || new Date().toISOString(),
          tags: context?.tags,
          ...context?.extra,
        },
      });
    } catch (dbError) {
      // Silently fail if database logging fails
      prodConsole.error("Failed to log error to database:", dbError);
    }
  }
}

// Singleton instance
export const errorReporter = new ErrorReporter();

// Initialize on module load
void errorReporter.initialize(); // initialize catches its own errors
