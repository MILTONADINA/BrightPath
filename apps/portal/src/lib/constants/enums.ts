/**
 * Shared enum constants that match the database enums
 * These should be used throughout the application to ensure consistency
 */

import { APP_ROLES as AppRolesMap } from "@/lib/rbac-constants";

export const APP_ROLES = Object.values(AppRolesMap).map((role) => ({
  value: role,
  label: role.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
}));

export const TENANT_TIERS = [
  { value: "free", label: "Free" },
  { value: "silver", label: "Silver" },
  { value: "gold", label: "Gold" },
  { value: "platinum", label: "Platinum" },
  { value: "diamond", label: "Diamond" },
  { value: "custom", label: "Custom" },
] as const;

// DEPRECATED: Use USER_ROLES from @/lib/constants/roles instead
// export const STAFF_ROLES = APP_ROLES.filter(role =>
//   !['student', 'parent', 'vendor'].includes(role.value)
// );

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

// Must match the backend AssessmentType @IsEnum
// (backend/src/assessments/dto/create-assessment.dto.ts). Any other value 400s.
export const ASSESSMENT_TYPES = [
  { value: "exam", label: "Exam" },
  { value: "quiz", label: "Quiz" },
  { value: "assignment", label: "Assignment" },
  { value: "project", label: "Project" },
  { value: "cat", label: "CAT" },
  { value: "midterm", label: "Midterm" },
  { value: "final", label: "Final" },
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

export const STUDENT_STATUSES = [
  { value: "active", label: "Active" },
  { value: "graduated", label: "Graduated" },
  { value: "suspended", label: "Suspended" },
  { value: "withdrawn", label: "Withdrawn" },
] as const;
