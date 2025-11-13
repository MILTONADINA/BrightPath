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
