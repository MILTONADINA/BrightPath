/**
 * Shared enum constants that match the database enums
 * These should be used throughout the application to ensure consistency
 */

export const APP_ROLES = [
  { value: "admin", label: "Administrator" },
  { value: "principal", label: "Principal" },
  { value: "teacher", label: "Teacher" },
  { value: "hod", label: "Head of Department" },
  { value: "exam_officer", label: "Exam Officer" },
  { value: "finance", label: "Finance Officer" },
  { value: "student", label: "Student" },
  { value: "parent", label: "Parent" },
] as const;

export const STAFF_ROLES = [
  { value: "admin", label: "Administrator" },
  { value: "principal", label: "Principal" },
  { value: "teacher", label: "Teacher" },
  { value: "hod", label: "Head of Department" },
  { value: "exam_officer", label: "Exam Officer" },
  { value: "finance", label: "Finance Officer" },
] as const;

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
