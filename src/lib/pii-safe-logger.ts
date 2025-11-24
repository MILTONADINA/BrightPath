/**
 * PII-Safe Logging Utility
 * Redacts sensitive data from logs to comply with FERPA/GDPR
 */

const PII_FIELDS = [
  'email', 'phone', 'guardian_email', 'guardian_phone',
  'password', 'temp_password', 'temporary_password',
  'ssn', 'national_id', 'passport', 'date_of_birth', 'dob',
  'address', 'medical_info', 'health'
];

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_REGEX = /(\+?\d{1,4}[\s-]?)?\(?\d{3}\)?[\s-]?\d{3}[\s-]?\d{4}/g;

/**
 * Redact sensitive fields from an object
 */
export function redactPII<T extends Record<string, unknown>>(obj: T): T {
  if (!obj || typeof obj !== 'object') return obj;

  const redacted = { ...obj };

  for (const key in redacted) {
    const value = redacted[key];
    const lowerKey = key.toLowerCase();

    // Redact known PII fields
    if (PII_FIELDS.some(field => lowerKey.includes(field))) {
      if (typeof value === 'string' && value.length > 0) {
        redacted[key] = '[REDACTED]' as T[Extract<keyof T, string>];
      }
    }

    // Recursively redact nested objects
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      redacted[key] = redactPII(value as Record<string, unknown>) as T[Extract<keyof T, string>];
    }

    // Redact arrays of objects
    if (Array.isArray(value)) {
      redacted[key] = value.map(item =>
        typeof item === 'object' && item !== null ? redactPII(item as Record<string, unknown>) : item
      ) as T[Extract<keyof T, string>];
    }
  }

  return redacted;
}

/**
 * Redact PII from text strings (emails, phones)
 */
export function redactPIIFromText(text: string): string {
  if (!text || typeof text !== 'string') return text;

  return text
    .replace(EMAIL_REGEX, '[EMAIL]')
    .replace(PHONE_REGEX, '[PHONE]');
}

/**
 * Safe logger that automatically redacts PII
 */
export const safeLogger = {
  log: (...args: unknown[]) => {
    const redacted = args.map(arg =>
      typeof arg === 'object' && arg !== null ? redactPII(arg as Record<string, unknown>) : redactPIIFromText(String(arg))
    );
    // eslint-disable-next-line no-console
    console.log('[SAFE]', ...redacted);
  },

  error: (...args: unknown[]) => {
    const redacted = args.map(arg =>
      typeof arg === 'object' && arg !== null ? redactPII(arg as Record<string, unknown>) : redactPIIFromText(String(arg))
    );
    console.error('[SAFE]', ...redacted);
  },

  warn: (...args: unknown[]) => {
    const redacted = args.map(arg =>
      typeof arg === 'object' && arg !== null ? redactPII(arg as Record<string, unknown>) : redactPIIFromText(String(arg))
    );
    console.warn('[SAFE]', ...redacted);
  },

  /**
   * Log row-level info with minimal details (no PII)
   */
  logRow: (rowNum: number, status: 'processing' | 'success' | 'error', message?: string) => {
    // eslint-disable-next-line no-console
    console.log(`[SAFE] Row ${rowNum}: ${status}${message ? ` - ${message}` : ''}`);
  },

  /**
   * Log aggregate metrics only (safe)
   */
  logMetrics: (metrics: { total?: number; success?: number; failed?: number; [key: string]: unknown }) => {
    // eslint-disable-next-line no-console
    console.log('[SAFE] Metrics:', metrics);
  }
};

/**
 * Create a sanitized error message for user display
 */
export function sanitizeErrorMessage(error: unknown): string {
  if (!error) return 'Unknown error';

  const message = (error instanceof Error ? error.message : String(error));

  // Redact PII from error messages
  return redactPIIFromText(message)
    .replace(/user_id|profile_id|tenant_id=[a-f0-9-]+/gi, '[ID]')
    .replace(/key \([a-z_]+\)=\([^)]+\)/gi, 'key constraint violation');
}
