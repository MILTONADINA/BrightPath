/**
 * Enhanced Error Reporting and Monitoring
 * Integrates with external services for production error tracking
 */

import { prodConsole } from "@/lib/production-logger";
import { shouldIgnoreError } from "@/lib/error-handler";
import { isTelemetryPermitted } from "@/lib/telemetry/telemetry-gate";
import type { ErrorContext, PerformanceMetric } from "./types";

class ErrorReporter {
  private isInitialized = false;
  private isProduction = import.meta.env.PROD;
  private sentryEnabled = false;

  async initialize() {
    if (this.isInitialized) return;

    try {
      // Initialize Sentry only in production, with a DSN, and when the
      // telemetry gate permits it (INV-SEC-032): the recorded owner decision
      // AND an explicit build flag. This runs at module load, so the gate must
      // be consulted here rather than only at the application entry point.
      if (
        this.isProduction &&
        import.meta.env.VITE_SENTRY_DSN &&
        isTelemetryPermitted("sentry")
      ) {
        const { init } = await import(
          "@sentry/browser"
        );

        init({
          dsn: import.meta.env.VITE_SENTRY_DSN,
          environment: import.meta.env.MODE,
          tracesSampleRate: 0.1, // 10% of transactions for performance monitoring
          beforeSend: (event) => {
            // Filter out browser extension errors
            if (shouldIgnoreError(event.exception?.values?.[0])) {
              return null;
            }
            return event;
          },
          integrations: [
            // Add browser integrations
          ],
        });

        this.sentryEnabled = true;
        prodConsole.log("Error reporting initialized with Sentry");
      }

      this.isInitialized = true;
    } catch (error) {
      prodConsole.error("Failed to initialize error reporting:", error);
    }
  }

  async reportError(error: Error, context?: ErrorContext): Promise<void> {
    try {
      // Always log locally first
      prodConsole.error("Error reported:", error, context);

      // Skip browser extension errors
      if (shouldIgnoreError(error)) {
        return;
      }

      // Report to external service if available
      if (this.sentryEnabled && this.isProduction) {
        const { captureException, setContext, getCurrentScope } = await import(
          "@sentry/browser"
        );

        if (context) {
          setContext("error_context", {
            userId: context.userId,
            tenantId: context.tenantId,
            schoolId: context.schoolId,
            url: context.url || window.location.href,
            timestamp: context.timestamp || new Date().toISOString(),
            ...context.extra,
          });

          const severityMap = {
            low: "info" as const,
            medium: "warning" as const,
            high: "error" as const,
            critical: "fatal" as const,
          };
          getCurrentScope().setLevel(severityMap[context.severity] || "error");
        }

        captureException(error);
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
      if (this.sentryEnabled && this.isProduction) {
        const { addBreadcrumb } = await import("@sentry/browser");

        addBreadcrumb({
          message: `Performance: ${metric.name}`,
          level: "info",
          data: {
            value: metric.value,
            unit: metric.unit,
            ...metric.tags,
          },
        });
      }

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
    userId: string,
    tenantId?: string,
    schoolId?: string
  ): Promise<void> {
    try {
      if (this.sentryEnabled) {
        const { setUser, setTag } = await import("@sentry/browser");

        setUser({
          id: userId,
          tenant_id: tenantId,
          school_id: schoolId,
        });

        if (tenantId) setTag("tenant_id", tenantId);
        if (schoolId) setTag("school_id", schoolId);
      }
    } catch (error) {
      prodConsole.error("Failed to set user context:", error);
    }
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
