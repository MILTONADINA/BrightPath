/**
 * Production-safe console wrapper
 * Prevents sensitive data logging and provides conditional logging
 */

const isDevelopment = import.meta.env.DEV;
const isProduction = import.meta.env.PROD;

// Sensitive keys to redact from logs.
// Matched as substrings against the LOWER-CASED object key, so every entry has
// to be lower-cased too. They were not: 'apiKey'/'consumerKey' were compared
// verbatim against 'apikey'/'consumerkey', never matched, and silently leaked
// M-Pesa/Daraja credentials into the console. `.map(toLowerCase)` keeps the
// list readable in camelCase while making the invariant impossible to break.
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
].map(key => key.toLowerCase());

function redactSensitive(obj: unknown): unknown {
  if (typeof obj !== 'object' || obj === null) {
    return obj;
  }

  // An Error keeps its identity, message and stack — the generic path below
  // would flatten it to {} because those properties are non-enumerable, and
  // that is the entire reason the error was logged.
  //
  // But it does NOT get to skip redaction. An earlier version returned the
  // Error whole, which was safe for a plain Error and wrong for AxiosError:
  // that subclass assigns `config`, `request` and `code` as own ENUMERABLE
  // properties, and config.headers.Authorization holds the live Supabase
  // Bearer token (packages/shared/src/api/client.ts sets it on every request).
  // So the token printed in clear on the production console at every one of
  // the 300+ prodConsole.error(..., error) call sites that pass an axios
  // rejection — a token that had been redacted before that change.
  //
  // Clone onto the same prototype, carry message/stack across as non-enumerable
  // (so a later redaction pass cannot pick them up either), and redact the own
  // enumerable properties exactly as any other object.
  if (obj instanceof Error) {
    const entries = Object.entries(obj);
    if (entries.length === 0) return obj;

    const clone = Object.create(Object.getPrototypeOf(obj)) as Record<
      string,
      unknown
    >;
    Object.defineProperty(clone, 'message', {
      value: obj.message,
      enumerable: false,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(clone, 'stack', {
      value: obj.stack,
      enumerable: false,
      writable: true,
      configurable: true,
    });
    for (const [key, value] of entries) {
      const keyLower = key.toLowerCase();
      clone[key] = SENSITIVE_KEYS.some((sk) => keyLower.includes(sk))
        ? '[REDACTED]'
        : redactSensitive(value);
    }
    return clone;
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
       
      console.log(...args.map(redactSensitive));
    }
  },

  /**
   * Debug logging (dev only)
   */
  debug: (...args: unknown[]) => {
    if (isDevelopment) {
       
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
      // Redact BEFORE serialising. This used to stringify the raw args, so a
      // password or consumerKey scrubbed from the console was still shipped
      // verbatim to the analytics/error tracker — a longer-lived and more
      // widely-readable sink than the console it was protected from.
      const message = args
        .map(redactSensitive)
        .map((a) => (typeof a === 'string' ? a : JSON.stringify(a)))
        .join(' ');
      globalErrorTracker.trackError(message, { severity: 'warning' }, 'warning');
    }
  },

  /**
   * Error logging (always logged but redacted in prod)
   */
  error: (...args: unknown[]) => {
    console.error(...(isProduction ? args.map(redactSensitive) : args));
    
    // Always track errors in analytics, even in dev (for testing)
    // Same rule as warn(): the tracker gets redacted content. The Error itself
    // passes through redactSensitive unchanged (see the instanceof branch), so
    // message and stack are preserved while any structured context around it is
    // scrubbed.
    const errorObj = args.find((a) => a instanceof Error) || redactSensitive(args[0]);
    const message = args
      .map(redactSensitive)
      .map((a) =>
        a instanceof Error
          ? a.message
          : typeof a === 'string'
            ? a
            : JSON.stringify(a),
      )
      .join(' ');
    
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
       
      console.info(...args.map(redactSensitive));
    }
  },
};
