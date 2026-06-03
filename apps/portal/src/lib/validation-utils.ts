/**
 * Centralized validation utilities with proper TypeScript types
 * Replaces scattered validation logic across components
 */

import { z } from 'zod';

/**
 * Email validation schema
 */
export const emailValidation = z
  .string()
  .trim()
  .toLowerCase()
  .email('Invalid email format')
  .max(255, 'Email must be less than 255 characters');

/**
 * Phone validation (Kenya format, expandable)
 */
export function getPhoneValidation(countryCode: string = 'KE') {
  const patterns: Record<string, RegExp> = {
    KE: /^(\+254|0)[17]\d{8}$/,
    UG: /^(\+256|0)[37]\d{8}$/,
    TZ: /^(\+255|0)[67]\d{8}$/,
    UK: /^(\+44|0)[1-9]\d{9,10}$/,
    US: /^(\+1)?[2-9]\d{9}$/,
  };

  const pattern = patterns[countryCode] || patterns.KE;

  return z
    .string()
    .trim()
    .regex(pattern, `Invalid phone number for ${countryCode}`);
}

/**
 * Admission number validation
 */
export const admissionNumberValidation = z
  .string()
  .trim()
  .toUpperCase()
  .min(3, 'Admission number must be at least 3 characters')
  .max(20, 'Admission number must be less than 20 characters')
  .regex(/^[A-Z0-9-/]+$/, 'Can only contain uppercase letters, numbers, hyphens, and slashes');

/**
 * Invoice number validation
 */
export const invoiceNumberValidation = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2,5}-\d{6,10}$/, 'Invalid invoice number format (e.g., INV-20240001)');

/**
 * Currency amount validation
 */
export const currencyAmountValidation = z
  .number()
  .positive('Amount must be positive')
  .finite('Amount must be a valid number')
  .refine((val) => {
    // Check for at most 2 decimal places
    const str = val.toString();
    const decimal = str.split('.')[1];
    return !decimal || decimal.length <= 2;
  }, 'Amount can have at most 2 decimal places');

/**
 * Percentage validation (0-100)
 */
export const percentageValidation = z
  .number()
  .min(0, 'Percentage must be at least 0')
  .max(100, 'Percentage must not exceed 100')
  .finite('Percentage must be a valid number');

/**
 * Grade/score validation
 */
export const scoreValidation = z
  .number()
  .min(0, 'Score must be at least 0')
  .max(100, 'Score must not exceed 100')
  .finite('Score must be a valid number');

/**
 * UUID validation
 */
export const uuidValidation = z
  .string()
  .uuid('Invalid UUID format');

/**
 * Name validation (person names)
 */
export const nameValidation = z
  .string()
  .trim()
  .min(1, 'Name is required')
  .max(100, 'Name must be less than 100 characters')
  .regex(/^[\p{L}\s'-]+$/u, 'Name can only contain letters, spaces, hyphens, and apostrophes');

/**
 * Text area validation
 */
export const textAreaValidation = z
  .string()
  .trim()
  .max(2000, 'Text must be less than 2000 characters');

/**
 * Date validation (future dates)
 */
export const futureDateValidation = z
  .date()
  .refine((date) => date > new Date(), 'Date must be in the future');

/**
 * Date validation (past dates)
 */
export const pastDateValidation = z
  .date()
  .refine((date) => date < new Date(), 'Date must be in the past');

/**
 * Password strength validation
 */
export function getPasswordValidation(options?: {
  minLength?: number;
  requireUppercase?: boolean;
  requireLowercase?: boolean;
  requireNumbers?: boolean;
  requireSpecialChars?: boolean;
}) {
  const {
    minLength = 10,
    requireUppercase = true,
    requireLowercase = true,
    requireNumbers = true,
    requireSpecialChars = true,
  } = options || {};

  let schema = z.string().min(minLength, `Password must be at least ${minLength} characters`);

  if (requireUppercase) {
    schema = schema.regex(/[A-Z]/, 'Password must contain at least one uppercase letter') as typeof schema;
  }
  if (requireLowercase) {
    schema = schema.regex(/[a-z]/, 'Password must contain at least one lowercase letter') as typeof schema;
  }
  if (requireNumbers) {
    schema = schema.regex(/\d/, 'Password must contain at least one number') as typeof schema;
  }
  if (requireSpecialChars) {
    schema = schema.regex(
      /[!@#$%^&*(),.?":{}|<>]/,
      'Password must contain at least one special character'
    ) as typeof schema;
  }

  return schema;
}

/**
 * File upload validation
 */
export function getFileValidation(options?: {
  maxSizeMB?: number;
  allowedTypes?: string[];
}) {
  const { maxSizeMB = 10, allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'] } = options || {};

  return z.object({
    name: z.string().min(1).max(255),
    size: z.number().max(maxSizeMB * 1024 * 1024, `File size must not exceed ${maxSizeMB}MB`),
    type: z.string().refine((type) => allowedTypes.includes(type), {
      message: `File type must be one of: ${allowedTypes.join(', ')}`,
    }),
  });
}

/**
 * URL validation
 */
export const urlValidation = z
  .string()
  .url('Invalid URL format')
  .refine((url) => {
    try {
      const parsed = new URL(url);
      return ['http:', 'https:'].includes(parsed.protocol);
    } catch {
      return false;
    }
  }, 'URL must use HTTP or HTTPS protocol');

/**
 * Pagination validation
 */
export function getPaginationValidation(maxPageSize: number = 100) {
  return z.object({
    page: z.number().int().positive().default(1),
    pageSize: z.number().int().positive().max(maxPageSize).default(20),
  });
}
