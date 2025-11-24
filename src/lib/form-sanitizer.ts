/**
 * Form input sanitization utilities
 */

import { sanitizeHtml, sanitizeFilename } from './input-validation';

export interface SanitizedFormData {
  [key: string]: unknown;
}

/**
 * Sanitize all string inputs in form data
 */
export function sanitizeFormData(formData: Record<string, unknown>): SanitizedFormData {
  const sanitized: SanitizedFormData = {};

  for (const [key, value] of Object.entries(formData)) {
    if (typeof value === 'string') {
      // Don't sanitize password fields
      if (key.toLowerCase().includes('password')) {
        sanitized[key] = value;
      } else if (key.toLowerCase().includes('filename') || key.toLowerCase().includes('file_name')) {
        sanitized[key] = sanitizeFilename(value);
      } else {
        sanitized[key] = sanitizeHtml(value);
      }
    } else if (Array.isArray(value)) {
      sanitized[key] = value.map(item =>
        typeof item === 'string' ? sanitizeHtml(item) : item
      );
    } else if (value !== null && typeof value === 'object') {
      sanitized[key] = sanitizeFormData(value as Record<string, unknown>);
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized;
}

/**
 * Create a sanitized form change handler
 */
export function createSanitizedChangeHandler(
  setter: (value: string) => void,
  sanitize = true
) {
  return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const value = e.target.value;
    if (sanitize && typeof value === 'string') {
      // Check if it's a password field
      const isPassword = e.target.type === 'password' ||
                        e.target.name?.toLowerCase().includes('password');
      setter(isPassword ? value : sanitizeHtml(value));
    } else {
      setter(value);
    }
  };
}
