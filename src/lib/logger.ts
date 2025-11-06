/**
 * Production-safe logging utility
 * Prevents sensitive data leakage and provides structured logging
 * Includes correlation IDs for distributed tracing
 */
import { supabase } from '@/integrations/supabase/client.ts';

// Lightweight ID generator (inline to avoid nanoid dependency)
const generateId = () => Math.random().toString(36).substring(2, 12);

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogContext {
  userId?: string;
  tenantId?: string;
  requestId?: string;
  correlationId?: string;
  [key: string]: unknown;
}

class Logger {
  private isDevelopment = import.meta.env.DEV;
  private logLevel: LogLevel = import.meta.env.PROD ? 'warn' : 'debug';

  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ['debug', 'info', 'warn', 'error'];
    const currentLevelIndex = levels.indexOf(this.logLevel);
    const requestedLevelIndex = levels.indexOf(level);
    return requestedLevelIndex >= currentLevelIndex;
  }

  private sanitizeContext(context?: LogContext): LogContext | undefined {
    if (!context) return undefined;

    const sanitized = { ...context };

    // Remove sensitive keys
    const sensitiveKeys = [
      'password',
      'token',
      'secret',
      'apiKey',
      'api_key',
      'consumerKey',
      'consumer_key',
      'consumerSecret',
      'consumer_secret',
      'passkey',
    ];

    for (const key of Object.keys(sanitized)) {
      if (sensitiveKeys.some(sk => key.toLowerCase().includes(sk))) {
        sanitized[key] = '[REDACTED]';
      }
    }

    return sanitized;
  }

  private formatMessage(level: LogLevel, message: string, context?: LogContext): string {
    const timestamp = new Date().toISOString();
    const sanitizedContext = this.sanitizeContext(context);

    return JSON.stringify({
      timestamp,
      level,
      message,
      ...sanitizedContext,
    });
  }

  debug(message: string, context?: LogContext): void {
    if (this.shouldLog('debug') && this.isDevelopment) {
      console.warn(this.formatMessage('debug', message, context));
    }
  }

  info(message: string, context?: LogContext): void {
    if (this.shouldLog('info')) {
      console.warn(this.formatMessage('info', message, context));
    }
  }

  warn(message: string, context?: LogContext): void {
    if (this.shouldLog('warn')) {
      console.warn(this.formatMessage('warn', message, context));
    }
  }

  error(message: string, error?: Error | unknown, context?: LogContext): void {
    if (this.shouldLog('error')) {
      // Generate correlation ID if not provided
      const correlationId = context?.correlationId || generateId();

      const errorContext = {
        ...context,
        correlationId,
        error: error instanceof Error ? {
          name: error.name,
          message: error.message,
          stack: this.isDevelopment ? error.stack : undefined,
        } : String(error),
      };

      console.error(this.formatMessage('error', message, errorContext));

      // Log to database asynchronously with correlation ID
      this.logToDatabase(message, error, errorContext);

      // Send to Sentry if available with correlation ID
      if (typeof window !== 'undefined' && (window as unknown).Sentry) {
        (window as unknown).Sentry.captureException(error, {
          tags: { correlationId },
          extra: this.sanitizeContext(context),
        });
      }
    }
  }

  private async logToDatabase(message: string, error?: Error | unknown, context?: LogContext): Promise<void> {
    try {


      const errorMessage = error instanceof Error ? error.message : String(error);
      const stackTrace = error instanceof Error ? error.stack : undefined;
      const errorType = error instanceof Error ? error.name : 'UnknownError';

      // Determine severity based on error type
      let severity: 'low' | 'medium' | 'high' | 'critical' = 'medium';
      if (errorType.includes('Auth') || errorType.includes('Permission')) {
        severity = 'high';
      } else if (errorType.includes('Network') || errorType.includes('Timeout')) {
        severity = 'critical';
      }

      await supabase.from('error_logs').insert({
        tenant_id: context?.tenantId,
        user_id: context?.userId,
        error_type: errorType,
        severity,
        message: `${message}: ${errorMessage}`,
        stack_trace: stackTrace,
        context: this.sanitizeContext(context),
        resolved: false,
      });
    } catch (dbError) {
      // If database logging fails, just log to console
      console.error('Failed to log error to database:', dbError);
    }
  }

  setLogLevel(level: LogLevel): void {
    this.logLevel = level;
  }
}

// Export singleton instance
export const logger = new Logger();
