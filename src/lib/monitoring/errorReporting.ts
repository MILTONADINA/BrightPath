/**
 * Enhanced Error Reporting and Monitoring
 * Integrates with external services for production error tracking
 */

import { prodConsole } from "@/lib/production-logger";
import { shouldIgnoreError } from "@/lib/error-handler";

export interface ErrorContext {
  userId?: string;
  tenantId?: string;
  schoolId?: string;
  userAgent?: string;
  url?: string;
  timestamp?: string;
  severity: "low" | "medium" | "high" | "critical";
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
}

export interface PerformanceMetric {
  name: string;
  value: number;
  unit: "ms" | "bytes" | "count" | "percentage";
  tags?: Record<string, string>;
  timestamp?: string;
}

class ErrorReporter {
  private isInitialized = false;
  private isProduction = import.meta.env.PROD;
  private sentryEnabled = false;

  async initialize() {
    if (this.isInitialized) return;

    try {
      // Initialize Sentry if available and in production
      if (this.isProduction && import.meta.env.VITE_SENTRY_DSN) {
        const { init, setUser, setTag, addBreadcrumb } = await import(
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
        const { captureException, setContext, setLevel } = await import(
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

          // Map severity to Sentry level
          const severityMap = {
            low: "info" as const,
            medium: "warning" as const,
            high: "error" as const,
            critical: "fatal" as const,
          };
          setLevel(severityMap[context.severity] || "error");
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
      const { supabase } = await import("@/integrations/supabase/client");

      // Only use columns that exist in the error_logs table:
      // error_type, message, stack_trace, tenant_id, user_id, metadata
      await supabase.from("error_logs").insert({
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
errorReporter.initialize();

// Global error handlers
export function setupGlobalErrorReporting(): void {
  // Unhandled promise rejections
  window.addEventListener("unhandledrejection", (event) => {
    const error =
      event.reason instanceof Error
        ? event.reason
        : new Error(String(event.reason));
    
    // Skip ignored errors (including ZodErrors from form validation)
    if (shouldIgnoreError(error)) {
      event.preventDefault();
      return;
    }

    errorReporter.reportError(error, {
      severity: "high",
      tags: { source: "unhandledrejection" },
      extra: { originalReason: event.reason },
    });
  });

  // Global errors
  window.addEventListener("error", (event) => {
    const error = event.error || new Error(event.message);
    errorReporter.reportError(error, {
      severity: "medium",
      tags: { source: "global_error" },
      extra: {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      },
    });
  });

  // Performance observer for monitoring
  if ("PerformanceObserver" in window) {
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === "navigation") {
            const navEntry = entry as PerformanceNavigationTiming;
            errorReporter.reportPerformanceMetric({
              name: "page_load_time",
              value: navEntry.loadEventEnd - navEntry.loadEventStart,
              unit: "ms",
              tags: { page: window.location.pathname },
            });
          }
        }
      });

      observer.observe({ entryTypes: ["navigation"] });
    } catch (error) {
      prodConsole.error("Failed to setup performance observer:", error);
    }
  }
}

// Utility functions for manual error reporting
export async function reportError(
  error: Error,
  context?: Partial<ErrorContext>
): Promise<void> {
  await errorReporter.reportError(error, {
    severity: "medium",
    timestamp: new Date().toISOString(),
    ...context,
  });
}

export async function reportCriticalError(
  error: Error,
  context?: Partial<ErrorContext>
): Promise<void> {
  await errorReporter.reportError(error, {
    severity: "critical",
    timestamp: new Date().toISOString(),
    ...context,
  });
}

export async function reportPerformanceIssue(
  name: string,
  value: number,
  threshold: number
): Promise<void> {
  if (value > threshold) {
    await errorReporter.reportPerformanceMetric({
      name,
      value,
      unit: "ms",
      tags: {
        performance_issue: "true",
        threshold: threshold.toString(),
      },
    });
  }
}
