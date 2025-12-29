/**
 * Production-safe console wrapper
 * Prevents sensitive data logging and provides conditional logging
 */

const isDevelopment = import.meta.env.DEV;
const isProduction = import.meta.env.PROD;

// Sensitive keys to redact from logs
const SENSITIVE_KEYS = [
  'password',
  'temp_password',
  'temporary_password',
  'token',
  'access_token',
  'refresh_token',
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
  'private_key',
  'privateKey',
  'ssn',
  'social_security',
  'credit_card',
  'card_number',
  'cvv',
  'bank_account',
  'routing_number',
  'account_number',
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

import { Analytics } from "./analytics";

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
    if (isProduction) {
      // Track warning as non-fatal error
      const message = args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ');
      Analytics.trackError(message, { severity: 'warning' }, 'warning');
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
    
    Analytics.trackError(errorObj as Error | string, { 
      severity: 'error',
      full_log: message
    }, 'error');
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
