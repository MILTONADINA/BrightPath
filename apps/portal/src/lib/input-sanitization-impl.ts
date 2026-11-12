/**
 * Input sanitization for forms. `sanitizeHtml` is the plain-text normaliser
 * (Feature 79 FR-006): control characters removed and trimmed, no lossy strip.
 */

import { sanitizeHtml } from './input-validation';
import { isObjectRecord } from './type-guards';

export function sanitizeObject(obj: Record<string, unknown>): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      // Don't sanitize password fields or CSRF tokens
      if (key.toLowerCase().includes('password') || key === '_csrfToken') {
        sanitized[key] = value;
      } else {
        sanitized[key] = sanitizeHtml(value);
      }
    } else if (Array.isArray(value)) {
      sanitized[key] = value.map(item => 
        typeof item === 'string' ? sanitizeHtml(item) : item
      );
    } else if (isObjectRecord(value)) {
      sanitized[key] = sanitizeObject(value);
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized;
}
