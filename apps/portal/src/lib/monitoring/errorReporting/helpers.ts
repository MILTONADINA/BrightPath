import { shouldIgnoreError } from "@/lib/error-handler";
import { prodConsole } from "@/lib/production-logger";
import { errorReporter } from "./reporter";
import type { ErrorContext } from "./types";

// Global error handlers
let globalErrorReportingSetUp = false;
export function setupGlobalErrorReporting(): void {
  // Idempotency guard: only register listeners once
  if (globalErrorReportingSetUp) return;
  globalErrorReportingSetUp = true;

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

    void errorReporter.reportError(error, { // reportError catches its own errors
      severity: "high",
      tags: { source: "unhandledrejection" },
      extra: { originalReason: event.reason },
    });
  });

  // Global errors
  window.addEventListener("error", (event) => {
    const error = event.error || new Error(event.message);
    void errorReporter.reportError(error, { // reportError catches its own errors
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
            void errorReporter.reportPerformanceMetric({ // reportPerformanceMetric catches its own errors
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
