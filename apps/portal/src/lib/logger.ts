/**
 * Production-safe logging utility
 * Prevents sensitive data leakage and provides structured logging
 * Includes correlation IDs for distributed tracing
 */
import { backendApi } from "@/lib/api/backendApi";

// SECURITY: Lightweight ID generator using crypto.randomUUID for security
// Used for correlation IDs in error tracking and audit logs
const generateId = () => {
  // Use crypto.randomUUID and extract first 10 chars for shorter IDs
  return crypto.randomUUID().replace(/-/g, "").substring(0, 12);
};

type LogLevel = "debug" | "info" | "warn" | "error";

interface LogContext {
  userId?: string;
  tenantId?: string;
  requestId?: string;
  correlationId?: string;
  [key: string]: unknown;
}

class Logger {
  private isDevelopment = import.meta.env.DEV;
  private logLevel: LogLevel = import.meta.env.PROD ? "warn" : "debug";

  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ["debug", "info", "warn", "error"];
    const currentLevelIndex = levels.indexOf(this.logLevel);
    const requestedLevelIndex = levels.indexOf(level);
    return requestedLevelIndex >= currentLevelIndex;
  }

  private sanitizeContext(context?: LogContext): LogContext | undefined {
    if (!context) return undefined;

    const sanitized = { ...context };

    // Remove sensitive keys
    const sensitiveKeys = [
      "password",
      "token",
      "secret",
      "apiKey",
      "api_key",
      "consumerKey",
      "consumer_key",
      "consumerSecret",
      "consumer_secret",
      "passkey",
    ];

    for (const key of Object.keys(sanitized)) {
      if (sensitiveKeys.some((sk) => key.toLowerCase().includes(sk))) {
        sanitized[key] = "[REDACTED]";
      }
    }

    return sanitized;
  }

  private formatMessage(
    level: LogLevel,
    message: string,
    context?: LogContext
  ): string {
    const timestamp = new Date().toISOString();
    const sanitizedContext = this.sanitizeContext(context);

    // In development, format with context for readability
    // Note: Using console.warn instead of console.log to comply with ESLint rules
    if (
      this.isDevelopment &&
      sanitizedContext &&
      Object.keys(sanitizedContext).length > 0
    ) {
      return `[${level.toUpperCase()}] ${message} - ${timestamp}\nContext: ${JSON.stringify(
        sanitizedContext,
        null,
        2
      )}`;
    }

    return JSON.stringify({
      timestamp,
      level,
      message,
      ...sanitizedContext,
    });
  }

  debug(message: string, context?: LogContext): void {
    if (this.shouldLog("debug") && this.isDevelopment) {
      // Use console.warn for debug in dev (ESLint allows warn/error only)
      console.warn(this.formatMessage("debug", message, context));
    }
  }

  info(message: string, context?: LogContext): void {
    if (this.shouldLog("info")) {
      // Use console.warn for info (ESLint allows warn/error only)
      console.warn(this.formatMessage("info", message, context));
    }
  }

  warn(message: string, context?: LogContext): void {
    if (this.shouldLog("warn")) {
      console.warn(this.formatMessage("warn", message, context));
    }
  }

  error(message: string, error?: Error | unknown, context?: LogContext): void {
    if (this.shouldLog("error")) {
      // Generate correlation ID if not provided
      const correlationId = context?.correlationId || generateId();

      const errorContext = {
        ...context,
        correlationId,
        error:
          error instanceof Error
            ? {
                name: error.name,
                message: error.message,
                stack: this.isDevelopment ? error.stack : undefined,
              }
            : String(error),
      };

      console.error(this.formatMessage("error", message, errorContext));

      // Log to database asynchronously with correlation ID
      void this.logToDatabase(message, error, errorContext); // void: logToDatabase catches its own errors

      // Send to Sentry if available with correlation ID
      if (typeof window !== "undefined" && "Sentry" in window) {
        const sentry = (
          window as {
            Sentry?: {
              captureException: (
                error: Error,
                options?: {
                  tags?: Record<string, string>;
                  extra?: Record<string, unknown>;
                }
              ) => void;
            };
          }
        ).Sentry;
        if (sentry) {
          sentry.captureException(error, {
            tags: { correlationId },
            extra: this.sanitizeContext(context),
          });
        }
      }
    }
  }

  private async logToDatabase(
    message: string,
    error?: Error | unknown,
    context?: LogContext
  ): Promise<void> {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const stackTrace = error instanceof Error ? error.stack : undefined;
    const errorType = error instanceof Error ? error.name : "UnknownError";

    // Determine severity based on error type
    let severity: "low" | "medium" | "high" | "critical" = "medium";
    if (errorType.includes("Auth") || errorType.includes("Permission")) {
      severity = "high";
    } else if (errorType.includes("Network") || errorType.includes("Timeout")) {
      severity = "critical";
    }

    // Use only columns that exist in error_logs: error_type, message, stack_trace, tenant_id, user_id, metadata
    try {
      await backendApi.post("/logs/errors", {
        tenant_id: context?.tenantId || null,
        user_id: context?.userId || null,
        error_type: errorType,
        message: `${message}: ${errorMessage}`,
        stack_trace: stackTrace || null,
        metadata: {
          severity,
          resolved: false,
          ...this.sanitizeContext(context),
        },
      });
    } catch (dbError) {
      console.error("Failed to log error to database:", dbError);
    }
  }

  setLogLevel(level: LogLevel): void {
    this.logLevel = level;
  }
}

// Export singleton instance
export const logger = new Logger();

// Production-safe console replacement - silences logs in production
export const prodConsole = {
  log: (...args: unknown[]) => {
    if (import.meta.env.DEV) {
      console.warn('[DEV LOG]', ...args);
    }
  },
  warn: (...args: unknown[]) => {
    console.warn(...args);
  },
  error: (...args: unknown[]) => {
    console.error(...args);
  },
  info: (...args: unknown[]) => {
    if (import.meta.env.DEV) {
      console.warn('[DEV INFO]', ...args);
    }
  },
  debug: (...args: unknown[]) => {
    if (import.meta.env.DEV) {
      console.warn('[DEV DEBUG]', ...args);
    }
  },
};
