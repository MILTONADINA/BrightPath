/**
 * Database query utilities for consistent, secure querying
 * Enforces explicit column selection and pagination
 */

import { getConfig } from './config';

/**
 * Student columns to select (never use SELECT *)
 */
export const STUDENT_COLUMNS = `
  id,
  profile_id,
  admission_number,
  admission_date,
  status,
  guardian_name,
  guardian_phone,
  guardian_email,
  guardian_relationship,
  medical_info,
  created_at,
  updated_at
` as const;

/**
 * Profile columns to select
 */
export const PROFILE_COLUMNS = `
  id,
  tenant_id,
  school_id,
  full_name,
  email,
  phone,
  date_of_birth,
  gender,
  avatar_url,
  created_at,
  updated_at
` as const;

/**
 * Invoice columns to select
 */
export const INVOICE_COLUMNS = `
  id,
  invoice_number,
  student_id,
  term_id,
  total_amount,
  paid_amount,
  status,
  due_date,
  notes,
  reminder_count,
  last_reminder_sent_at,
  created_at,
  created_by,
  updated_at
` as const;

/**
 * Payment columns to select
 */
export const PAYMENT_COLUMNS = `
  id,
  invoice_id,
  amount,
  method,
  status,
  payment_reference,
  transaction_ref,
  phone_number,
  provider,
  metadata,
  paid_at,
  processed_at,
  created_at,
  updated_at
` as const;

/**
 * Grade columns to select
 */
export const GRADE_COLUMNS = `
  id,
  student_id,
  assessment_id,
  score,
  grade,
  remarks,
  submitted_by,
  submitted_at,
  verified_by,
  verified_at,
  created_at,
  updated_at
` as const;

/**
 * Assessment columns to select
 */
export const ASSESSMENT_COLUMNS = `
  id,
  name,
  course_id,
  class_section_id,
  term_id,
  assessment_type,
  date,
  total_marks,
  passing_marks,
  status,
  workflow_status,
  hod_verified_at,
  hod_verified_by,
  exam_verified_at,
  exam_verified_by,
  released_at,
  released_by,
  created_at,
  created_by,
  updated_at
` as const;

/**
 * Attendance record columns to select
 */
export const ATTENDANCE_COLUMNS = `
  id,
  session_id,
  student_id,
  status,
  notes,
  created_at
` as const;

/**
 * Fee profile columns to select
 */
export const FEE_PROFILE_COLUMNS = `
  id,
  tenant_id,
  school_id,
  name,
  description,
  amount,
  is_mandatory,
  term_id,
  class_section_id,
  created_at
` as const;

/**
 * Apply default query limit from config
 */
export function applyQueryLimit<T>(
  query: T,
  customLimit?: number
): T {
  const config = getConfig();
  const limit = customLimit || config.database.queryLimit;
  type QueryWithLimit = { limit: (n: number) => T };
  return (query as QueryWithLimit).limit(limit);
}

/**
 * Apply pagination to a query
 */
export function applyPagination<T>(
  query: T,
  page: number,
  pageSize: number
): T {
  const config = getConfig();
  const safePageSize = Math.min(pageSize, config.pagination.maxPageSize);
  const start = (page - 1) * safePageSize;
  const end = start + safePageSize - 1;
  type QueryWithRange = { range: (start: number, end: number) => T };
  return (query as QueryWithRange).range(start, end);
}

/**
 * Apply ordering to a query
 */
export function applyOrdering<T>(
  query: T,
  column: string,
  ascending: boolean = false
): T {
  type QueryWithOrder = { order: (column: string, options?: { ascending?: boolean }) => T };
  return (query as QueryWithOrder).order(column, { ascending });
}

/**
 * Select student with profile
 */
export const SELECT_STUDENT_WITH_PROFILE = `
  ${STUDENT_COLUMNS},
  profiles (${PROFILE_COLUMNS})
` as const;

/**
 * Select invoice with student
 */
export const SELECT_INVOICE_WITH_STUDENT = `
  ${INVOICE_COLUMNS},
  students (
    ${STUDENT_COLUMNS},
    profiles (${PROFILE_COLUMNS})
  )
` as const;

/**
 * Select invoice with items
 */
export const SELECT_INVOICE_WITH_ITEMS = `
  ${INVOICE_COLUMNS},
  invoice_items (
    id,
    description,
    amount,
    fee_profile_id,
    created_at
  )
` as const;

/**
 * Select grade with student and assessment
 */
export const SELECT_GRADE_WITH_DETAILS = `
  ${GRADE_COLUMNS},
  students (
    ${STUDENT_COLUMNS},
    profiles (${PROFILE_COLUMNS})
  ),
  assessments (${ASSESSMENT_COLUMNS})
` as const;

/**
 * Column selections for common queries
 */
export const COLUMN_SELECTIONS = {
  student: STUDENT_COLUMNS,
  profile: PROFILE_COLUMNS,
  invoice: INVOICE_COLUMNS,
  payment: PAYMENT_COLUMNS,
  grade: GRADE_COLUMNS,
  assessment: ASSESSMENT_COLUMNS,
  attendance: ATTENDANCE_COLUMNS,
  feeProfile: FEE_PROFILE_COLUMNS,
  studentWithProfile: SELECT_STUDENT_WITH_PROFILE,
  invoiceWithStudent: SELECT_INVOICE_WITH_STUDENT,
  invoiceWithItems: SELECT_INVOICE_WITH_ITEMS,
  gradeWithDetails: SELECT_GRADE_WITH_DETAILS,
} as const;

/**
 * Build a safe query with automatic limit and column selection
 */
export function buildSafeQuery<T>(
  query: T,
  options?: {
    limit?: number;
    page?: number;
    pageSize?: number;
    orderBy?: string;
    ascending?: boolean;
  }
): T {
  let safeQuery = query;

  // Apply limit or pagination
  if (options?.page && options?.pageSize) {
    safeQuery = applyPagination(safeQuery, options.page, options.pageSize);
  } else {
    safeQuery = applyQueryLimit(safeQuery, options?.limit);
  }

  // Apply ordering if specified
  if (options?.orderBy) {
    safeQuery = applyOrdering(safeQuery, options.orderBy, options.ascending);
  }

  return safeQuery;
}
