/**
 * Shared enum constants that match the database enums
 * These should be used throughout the application to ensure consistency
 */

import { APP_ROLES as AppRolesMap } from "@/lib/rbac-constants";

export const APP_ROLES = Object.values(AppRolesMap).map(role => ({
  value: role,
  label: role.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
}));

export const STAFF_ROLES = APP_ROLES.filter(role =>
  !['student', 'parent', 'vendor'].includes(role.value)
);

export const PAYMENT_METHODS = [
  { value: "mpesa", label: "M-Pesa" },
  { value: "mtn_momo", label: "MTN MoMo" },
  { value: "airtel_money", label: "Airtel Money" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "card", label: "Card" },
  { value: "cash", label: "Cash" },
] as const;

export const GUARDIAN_RELATIONSHIPS = [
  { value: "Father", label: "Father" },
  { value: "Mother", label: "Mother" },
  { value: "Guardian", label: "Guardian" },
  { value: "Uncle", label: "Uncle" },
  { value: "Aunt", label: "Aunt" },
  { value: "Grandfather", label: "Grandfather" },
  { value: "Grandmother", label: "Grandmother" },
  { value: "Sibling", label: "Sibling" },
  { value: "Other", label: "Other" },
] as const;

export const STUDENT_STATUS = [
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
  { value: "graduated", label: "Graduated" },
  { value: "withdrawn", label: "Withdrawn" },
] as const;

// Alias for backward compatibility
export const STUDENT_STATUSES = STUDENT_STATUS;

export const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
] as const;

export const INVOICE_STATUS = [
  { value: "draft", label: "Draft" },
  { value: "pending", label: "Pending" },
  { value: "partial", label: "Partially Paid" },
  { value: "paid", label: "Paid" },
  { value: "overdue", label: "Overdue" },
  { value: "cancelled", label: "Cancelled" },
] as const;

export const PAYMENT_STATUS = [
  { value: "pending", label: "Pending" },
  { value: "completed", label: "Completed" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
] as const;

// Additional constants from constants.ts
export const APP_NAME = "SchoolHub";
export const APP_VERSION = "1.0.0";
export const DEFAULT_CURRENCY = "KES";
export const SUPPORTED_CURRENCIES = ["KES", "USD", "EUR", "GBP"] as const;

export const ATTENDANCE_STATUSES = [
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "late", label: "Late" },
  { value: "excused", label: "Excused" },
] as const;

export const ASSESSMENT_TYPES = [
  { value: "exam", label: "Exam" },
  { value: "test", label: "Test" },
  { value: "quiz", label: "Quiz" },
  { value: "assignment", label: "Assignment" },
  { value: "project", label: "Project" },
] as const;

export const GRADE_RANGES = [
  { min: 90, max: 100, grade: "A", color: "text-success" },
  { min: 80, max: 89, grade: "B", color: "text-primary" },
  { min: 70, max: 79, grade: "C", color: "text-muted-foreground" },
  { min: 60, max: 69, grade: "D", color: "text-accent" },
  { min: 0, max: 59, grade: "F", color: "text-destructive" },
] as const;

export const NOTIFICATION_CHANNELS = [
  { value: "email", label: "Email" },
  { value: "sms", label: "SMS" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "push", label: "Push Notification" },
] as const;

export const INVOICE_STATUSES = [
  { value: "pending", label: "Pending" },
  { value: "paid", label: "Paid" },
  { value: "overdue", label: "Overdue" },
  { value: "cancelled", label: "Cancelled" },
] as const;

// Date formats
export const DATE_FORMAT = "yyyy-MM-dd";
export const DATETIME_FORMAT = "yyyy-MM-dd HH:mm:ss";
export const DISPLAY_DATE_FORMAT = "MMM dd, yyyy";
export const DISPLAY_DATETIME_FORMAT = "MMM dd, yyyy HH:mm";

// Validation rules
export const VALIDATION_RULES = {
  MIN_PASSWORD_LENGTH: 8,
  MAX_FILE_SIZE: 5 * 1024 * 1024, // 5MB
  ALLOWED_IMAGE_TYPES: ["image/jpeg", "image/png", "image/webp"],
  ALLOWED_DOCUMENT_TYPES: [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  PHONE_REGEX: /^(\+254|0)[17]\d{8}$/,
  EMAIL_REGEX: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
} as const;
