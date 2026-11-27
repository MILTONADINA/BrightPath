/**
 * Input sanitization and validation utilities
 * Prevents XSS, SQL injection, and other injection attacks
 */

import { z } from 'zod';
import { sanitizeString, isValidEmail, sanitizeUrl, escapeSQLWildcards } from './security';
import { normalizePlainText } from './plain-text';
import { isObjectRecord } from './type-guards';

/**
 * Sanitize user input by removing potentially harmful content
 */
export function sanitizeInput(input: string): string {
  return sanitizeString(input);
}

/**
 * Plain text that may look like markup (Feature 79 FR-006): returned as text
 * (control characters removed, trimmed) for React to encode on render. Never
 * assign the result to innerHTML; rich text uses the backend sanitizer.
 */
export function sanitizeHtml(html: string): string {
  return normalizePlainText(html);
}

/**
 * Validate and sanitize email
 */
export function validateEmail(email: string): { valid: boolean; sanitized: string; error?: string } {
  const sanitized = sanitizeInput(email).toLowerCase().trim();

  if (!isValidEmail(sanitized)) {
    return { valid: false, sanitized, error: 'Invalid email format' };
  }

  return { valid: true, sanitized };
}

/**
 * Validate and sanitize phone number
 */
export function validatePhone(phone: string): { valid: boolean; sanitized: string; error?: string } {
  const sanitized = sanitizeInput(phone).replace(/\s/g, '');

  // Support international format
  const phoneRegex = /^(\+?[1-9]\d{1,14})$/;

  if (!phoneRegex.test(sanitized)) {
    return { valid: false, sanitized, error: 'Invalid phone number format' };
  }

  return { valid: true, sanitized };
}

/**
 * Validate and sanitize URL
 */
export function validateUrl(url: string): { valid: boolean; sanitized: string | null; error?: string } {
  const sanitized = sanitizeUrl(url);

  if (!sanitized) {
    return { valid: false, sanitized: null, error: 'Invalid or unsafe URL' };
  }

  return { valid: true, sanitized };
}

/**
 * Validate and sanitize numeric input
 */
export function validateNumber(value: unknown, options?: {
  min?: number;
  max?: number;
  integer?: boolean;
}): { valid: boolean; sanitized: number | null; error?: string } {
  const num = Number(value);

  if (isNaN(num)) {
    return { valid: false, sanitized: null, error: 'Invalid number' };
  }

  if (options?.integer && !Number.isInteger(num)) {
    return { valid: false, sanitized: null, error: 'Must be an integer' };
  }

  if (options?.min !== undefined && num < options.min) {
    return { valid: false, sanitized: null, error: `Must be at least ${options.min}` };
  }

  if (options?.max !== undefined && num > options.max) {
    return { valid: false, sanitized: null, error: `Must be at most ${options.max}` };
  }

  return { valid: true, sanitized: num };
}

/**
 * Validate and sanitize date
 */
export function validateDate(date: unknown): { valid: boolean; sanitized: Date | null; error?: string } {
  if (typeof date !== 'string' && typeof date !== 'number' && !(date instanceof Date)) {
    return { valid: false, sanitized: null, error: 'Invalid date' };
  }
  const d = new Date(date);

  if (isNaN(d.getTime())) {
    return { valid: false, sanitized: null, error: 'Invalid date' };
  }

  return { valid: true, sanitized: d };
}

/**
 * Sanitize search query for database use
 */
export function sanitizeSearchQuery(query: string): string {
  return escapeSQLWildcards(sanitizeInput(query));
}

/**
 * Validate file upload
 */
export function validateFile(file: File, options?: {
  maxSize?: number;
  allowedTypes?: string[];
}): { valid: boolean; error?: string } {
  const maxSize = options?.maxSize || 5 * 1024 * 1024; // 5MB default
  const allowedTypes = options?.allowedTypes || [
    'image/jpeg',
    'image/png',
    'image/gif',
    'application/pdf',
  ];

  if (file.size > maxSize) {
    return {
      valid: false,
      error: `File size must be less than ${(maxSize / 1024 / 1024).toFixed(2)}MB`
    };
  }

  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: `File type ${file.type} is not allowed`
    };
  }

  return { valid: true };
}

/**
 * Sanitize object by applying sanitization to all string values
 */
export function sanitizeObject<T extends Record<string, unknown>>(obj: T): T {
  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      sanitized[key] = sanitizeInput(value);
    } else if (Array.isArray(value)) {
      sanitized[key] = value.map(item =>
        typeof item === 'string' ? sanitizeInput(item) : item
      );
    } else if (isObjectRecord(value)) {
      sanitized[key] = sanitizeObject(value);
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized as T;
}

/**
 * Create a validated schema with sanitization
 */
export function createValidatedSchema<T extends z.ZodRawShape>(shape: T) {
  return z.object(shape).transform(sanitizeObject);
}

/**
 * Validate form data with schema
 */
export function validateFormData<T>(
  data: unknown,
  schema: z.ZodSchema<T>
): { valid: boolean; data?: T; errors?: Record<string, string> } {
  try {
    const validated = schema.parse(data);
    return { valid: true, data: validated };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errors: Record<string, string> = {};
      error.issues.forEach(err => {
        const path = err.path.join('.');
        errors[path] = err.message;
      });
      return { valid: false, errors };
    }
    return { valid: false, errors: { _general: 'Validation failed' } };
  }
}
