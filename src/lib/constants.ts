// Application-wide constants

export const APP_NAME = "SchoolHub";
export const APP_VERSION = "1.0.0";

// Date formats
export const DATE_FORMAT = "yyyy-MM-dd";
export const DATETIME_FORMAT = "yyyy-MM-dd HH:mm:ss";
export const DISPLAY_DATE_FORMAT = "MMM dd, yyyy";
export const DISPLAY_DATETIME_FORMAT = "MMM dd, yyyy HH:mm";

// Pagination - moved to config.ts
// Use getConfig().pagination instead

// Currency
export const DEFAULT_CURRENCY = "KES";
export const SUPPORTED_CURRENCIES = ["KES", "USD", "EUR", "GBP"];

// Status options
export const STUDENT_STATUSES = [
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
  { value: "graduated", label: "Graduated" },
  { value: "withdrawn", label: "Withdrawn" },
];

export const INVOICE_STATUSES = [
  { value: "pending", label: "Pending" },
  { value: "paid", label: "Paid" },
  { value: "overdue", label: "Overdue" },
  { value: "cancelled", label: "Cancelled" },
];

export const PAYMENT_METHODS = [
  { value: "mpesa", label: "M-Pesa" },
  { value: "bank", label: "Bank Transfer" },
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
];

export const ATTENDANCE_STATUSES = [
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "late", label: "Late" },
  { value: "excused", label: "Excused" },
];

export const ASSESSMENT_TYPES = [
  { value: "exam", label: "Exam" },
  { value: "test", label: "Test" },
  { value: "quiz", label: "Quiz" },
  { value: "assignment", label: "Assignment" },
  { value: "project", label: "Project" },
];

// Grade ranges - using design system tokens
export const GRADE_RANGES = [
  { min: 90, max: 100, grade: "A", color: "text-success" },
  { min: 80, max: 89, grade: "B", color: "text-primary" },
  { min: 70, max: 79, grade: "C", color: "text-muted-foreground" },
  { min: 60, max: 69, grade: "D", color: "text-accent" },
  { min: 0, max: 59, grade: "F", color: "text-destructive" },
];

// Notification channels
export const NOTIFICATION_CHANNELS = [
  { value: "email", label: "Email" },
  { value: "sms", label: "SMS" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "push", label: "Push Notification" },
];

// Time slots for timetable - moved to config.ts
// Use getConfig().timetable.defaultSlots instead

export const DAYS_OF_WEEK = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
  { value: 7, label: "Sunday" },
];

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
};
