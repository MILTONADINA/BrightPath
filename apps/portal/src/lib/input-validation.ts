/**
 * Input validation utilities
 * Centralized validation for common input types
 */

import { z } from 'zod';
import { getConfig } from './config';
import { normalizePlainText } from './plain-text';

// Email validation
export const emailSchema = z.string()
  .trim()
  .email('Invalid email address')
  .max(255, 'Email must be less than 255 characters');

// Password validation
export function getPasswordSchema() {
  const config = getConfig();
  let schema = z.string()
    .min(config.security.passwordMinLength, `Password must be at least ${config.security.passwordMinLength} characters`);

  if (config.security.passwordRequireUppercase) {
    schema = schema.regex(/[A-Z]/, 'Password must contain at least one uppercase letter');
  }
  if (config.security.passwordRequireLowercase) {
    schema = schema.regex(/[a-z]/, 'Password must contain at least one lowercase letter');
  }
  if (config.security.passwordRequireNumbers) {
    schema = schema.regex(/\d/, 'Password must contain at least one number');
  }
  if (config.security.passwordRequireSpecialChars) {
    schema = schema.regex(/[!@#$%^&*(),.?":{}|<>]/, 'Password must contain at least one special character');
  }

  return schema;
}

// Phone validation
export function getPhoneSchema() {
  const config = getConfig();
  return z.string()
    .trim()
    .regex(new RegExp(config.locale.phoneRegex), 'Invalid phone number format');
}

// Currency amount validation
export const currencyAmountSchema = z.number()
  .positive('Amount must be positive')
  .finite('Amount must be a valid number')
  .multipleOf(0.01, 'Amount can have at most 2 decimal places');

// Date validation
export const futureDateSchema = z.date()
  .refine((date) => date > new Date(), 'Date must be in the future');

export const pastDateSchema = z.date()
  .refine((date) => date < new Date(), 'Date must be in the past');

// File upload validation
export function getFileSchema() {
  const config = getConfig();
  return z.object({
    name: z.string().min(1).max(255),
    size: z.number().max(config.upload.maxFileSize, `File size must not exceed ${config.upload.maxFileSize / 1048576}MB`),
    type: z.string().refine(
      (type) => config.upload.allowedTypes.includes(type),
      `File type must be one of: ${config.upload.allowedTypes.join(', ')}`
    ),
  });
}

// Pagination validation
export function getPaginationSchema() {
  const config = getConfig();
  return z.object({
    page: z.number().int().positive().default(1),
    pageSize: z.number()
      .int()
      .positive()
      .max(config.pagination.maxPageSize, `Page size must not exceed ${config.pagination.maxPageSize}`)
      .default(config.pagination.defaultPageSize),
  });
}

// UUID validation
export const uuidSchema = z.string().uuid('Invalid UUID format');

// Common text input validation
export const nameSchema = z.string()
  .trim()
  .min(1, 'Name is required')
  .max(100, 'Name must be less than 100 characters')
  .regex(/^[a-zA-Z\s'-]+$/, 'Name can only contain letters, spaces, hyphens, and apostrophes');

export const textAreaSchema = z.string()
  .trim()
  .max(2000, 'Text must be less than 2000 characters');

// Invoice number validation
export const invoiceNumberSchema = z.string()
  .trim()
  .regex(/^[A-Z]{2,5}-\d{6,10}$/, 'Invalid invoice number format (e.g., INV-20240001)');

// Admission number validation
export const admissionNumberSchema = z.string()
  .trim()
  .min(3, 'Admission number must be at least 3 characters')
  .max(20, 'Admission number must be less than 20 characters')
  .regex(/^[A-Z0-9-/]+$/, 'Admission number can only contain uppercase letters, numbers, hyphens, and slashes');

// Grade/score validation
export const scoreSchema = z.number()
  .min(0, 'Score must be at least 0')
  .max(100, 'Score must not exceed 100')
  .finite('Score must be a valid number');

// Sanitization helpers
/**
 * Plain-text normalisation (Feature 79 FR-006/FR-007). Despite the historical
 * name this does NOT parse or strip HTML: plain text is encoded by React on
 * render and validated by the backend. Removes control characters and trims.
 * Rich text must use the backend's allowlisted sanitizer, never this.
 */
export function sanitizeHtml(input: string): string {
  return normalizePlainText(input);
}

export function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[^\w.-]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_|_$/g, '');
}

export function sanitizeSqlLike(input: string): string {
  return input.replace(/[_%\\]/g, '\\$&');
}
