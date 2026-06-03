/**
 * Centralized validation schemas using Zod
 * All form validations should be defined here
 */

import { z } from 'zod';

// User schemas
export const emailSchema = z.string()
  .trim()
  .toLowerCase()
  .email('Invalid email address')
  .max(255, 'Email must be less than 255 characters');

export const phoneSchema = z.string()
  .trim()
  .regex(/^(\+?[1-9]\d{1,14})$/, 'Invalid phone number format');

export const passwordSchema = z.string()
  .min(12, 'Password must be at least 12 characters')
  .max(128, 'Password must be less than 128 characters')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^a-zA-Z0-9]/, 'Password must contain at least one special character');

export const nameSchema = z.string()
  .trim()
  .min(1, 'Name is required')
  .max(100, 'Name must be less than 100 characters')
  .regex(/^[a-zA-Z\s'-]+$/, 'Name can only contain letters, spaces, hyphens, and apostrophes');

// Student schemas
export const admissionNumberSchema = z.string()
  .trim()
  .min(1, 'Admission number is required')
  .max(50, 'Admission number must be less than 50 characters')
  .regex(/^[A-Z0-9-]+$/, 'Admission number can only contain uppercase letters, numbers, and hyphens');

export const studentSchema = z.object({
  full_name: nameSchema,
  email: emailSchema.optional(),
  phone: phoneSchema.optional(),
  date_of_birth: z.coerce.date(),
  gender: z.enum(['male', 'female', 'other']),
  admission_number: admissionNumberSchema,
  admission_date: z.coerce.date(),
  guardian_name: nameSchema,
  guardian_phone: phoneSchema,
  guardian_email: emailSchema,
  guardian_relationship: z.string().min(1, 'Guardian relationship is required'),
  medical_info: z.string().max(1000, 'Medical info must be less than 1000 characters').optional(),
});

// Payment schemas
export const amountSchema = z.number()
  .positive('Amount must be positive')
  .max(10000000, 'Amount cannot exceed 10,000,000')
  .multipleOf(0.01, 'Amount must have at most 2 decimal places');

export const mpesaPhoneSchema = z.string()
  .trim()
  .regex(/^(\+254|254|0)[17]\d{8}$/, 'Invalid M-Pesa phone number format');

export const invoiceSchema = z.object({
  student_id: z.string().uuid('Invalid student ID'),
  term_id: z.string().uuid('Invalid term ID'),
  total_amount: amountSchema,
  due_date: z.coerce.date(),
  notes: z.string().max(500, 'Notes must be less than 500 characters').optional(),
});

// Grade schemas
export const gradeScoreSchema = z.number()
  .min(0, 'Score cannot be negative')
  .max(100, 'Score cannot exceed 100');

export const gradeSchema = z.object({
  student_id: z.string().uuid('Invalid student ID'),
  assessment_id: z.string().uuid('Invalid assessment ID'),
  score: gradeScoreSchema,
  remarks: z.string().max(500, 'Remarks must be less than 500 characters').optional(),
});

// Communication schemas
export const messageSchema = z.object({
  recipients: z.array(z.string().uuid()).min(1, 'At least one recipient is required'),
  subject: z.string().min(1, 'Subject is required').max(200, 'Subject must be less than 200 characters').optional(),
  message: z.string().min(1, 'Message is required').max(1000, 'Message must be less than 1000 characters'),
  channel: z.enum(['email', 'sms', 'whatsapp', 'push']),
});

// Search schemas
export const searchQuerySchema = z.string()
  .trim()
  .max(100, 'Search query must be less than 100 characters');

export const paginationSchema = z.object({
  page: z.number().int().positive().default(1),
  pageSize: z.number().int().positive().max(100).default(20),
});

// File upload schemas
export const fileUploadSchema = z.object({
  name: z.string().min(1, 'File name is required'),
  type: z.string().min(1, 'File type is required'),
  size: z.number().positive().max(5 * 1024 * 1024, 'File size must be less than 5MB'),
});

// Date range schemas
export const dateRangeSchema = z.object({
  start_date: z.coerce.date(),
  end_date: z.coerce.date(),
}).refine(data => data.end_date >= data.start_date, {
  message: 'End date must be after start date',
  path: ['end_date'],
});

// Export type helpers
export type StudentInput = z.infer<typeof studentSchema>;
export type InvoiceInput = z.infer<typeof invoiceSchema>;
export type GradeInput = z.infer<typeof gradeSchema>;
export type MessageInput = z.infer<typeof messageSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
