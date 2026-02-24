/**
 * Production-safe console wrapper
 * Prevents sensitive data logging and provides conditional logging
 */

const isDevelopment = import.meta.env.DEV;
const isProduction = import.meta.env.PROD;

// Sensitive keys to redact from logs
const SENSITIVE_KEYS = [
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
  'pin',
  'otp',
  'authorization',
];

function redactSensitive(obj: unknown): unknown {
  if (typeof obj !== 'object' || obj === null) {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(redactSensitive);
  }

  const redacted: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    const keyLower = key.toLowerCase();
    const isSensitive = SENSITIVE_KEYS.some(sk => keyLower.includes(sk));

    if (isSensitive) {
      redacted[key] = '[REDACTED]';
    } else if (typeof value === 'object') {
      redacted[key] = redactSensitive(value);
    } else {
      redacted[key] = value;
    }
  }

  return redacted;
}

// Removed direct import to break circular dependency with analytics.ts
// import { Analytics } from "./analytics";

type ErrorTracker = {
  trackError: (error: Error | string, context: Record<string, unknown>, severity: 'error' | 'warning' | 'info') => void;
};

let globalErrorTracker: ErrorTracker | null = null;

export const registerErrorTracker = (tracker: ErrorTracker) => {
  globalErrorTracker = tracker;
};

export const prodConsole = {
  /**
   * Development-only logging
   */
  log: (...args: unknown[]) => {
    if (isDevelopment) {
      // eslint-disable-next-line no-console
      console.log(...args.map(redactSensitive));
    }
  },

  /**
   * Debug logging (dev only)
   */
  debug: (...args: unknown[]) => {
    if (isDevelopment) {
      // eslint-disable-next-line no-console
      console.debug(...args.map(redactSensitive));
    }
  },

  /**
   * Warning (always logged but redacted in prod)
   */
  warn: (...args: unknown[]) => {
    console.warn(...(isProduction ? args.map(redactSensitive) : args));
    if (isProduction && globalErrorTracker) {
      // Track warning as non-fatal error
      const message = args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ');
      globalErrorTracker.trackError(message, { severity: 'warning' }, 'warning');
    }
  },

  /**
   * Error logging (always logged but redacted in prod)
   */
  error: (...args: unknown[]) => {
    console.error(...(isProduction ? args.map(redactSensitive) : args));
    
    // Always track errors in analytics, even in dev (for testing)
    const errorObj = args.find(a => a instanceof Error) || args[0];
    const message = args.map(a => a instanceof Error ? a.message : (typeof a === 'string' ? a : JSON.stringify(a))).join(' ');
    
    if (globalErrorTracker) {
      globalErrorTracker.trackError(errorObj as Error | string, { 
        severity: 'error',
        full_log: message
      }, 'error');
    }
  },

  /**
   * Info logging (controlled by environment)
   */
  info: (...args: unknown[]) => {
    if (!isProduction) {
      // eslint-disable-next-line no-console
      console.info(...args.map(redactSensitive));
    }
  },
};
