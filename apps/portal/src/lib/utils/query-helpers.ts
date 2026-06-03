/**
 * Query Helper Utilities
 * Provides standardized column selection helpers to avoid SELECT * queries
 */

import { getColumns } from "@/lib/constants/db-columns";
import {
  PROFILE_COLUMNS,
  STUDENT_COLUMNS,
  STAFF_COLUMNS,
  DEPARTMENT_COLUMNS,
  COURSE_COLUMNS,
  ASSESSMENT_COLUMNS,
  GRADE_COLUMNS,
  INVOICE_COLUMNS,
  PAYMENT_COLUMNS,
  FEE_PROFILE_COLUMNS,
  ATTENDANCE_SESSION_COLUMNS,
  ATTENDANCE_RECORD_COLUMNS,
  AUDIT_LOG_COLUMNS,
  TENANT_COLUMNS,
  SCHOOL_COLUMNS,
  PLAN_TEMPLATE_COLUMNS,
  TENANT_SUBSCRIPTION_COLUMNS,
  ENTITLEMENT_COLUMNS,
  USAGE_COUNTER_COLUMNS,
} from "@/lib/constants/db-columns";

/**
 * Common column selections for tables
 * Use these constants instead of SELECT *
 */
export const SELECT_COLUMNS = {
  profiles: getColumns(PROFILE_COLUMNS),
  students: getColumns(STUDENT_COLUMNS),
  staff: getColumns(STAFF_COLUMNS),
  departments: getColumns(DEPARTMENT_COLUMNS),
  courses: getColumns(COURSE_COLUMNS),
  assessments: getColumns(ASSESSMENT_COLUMNS),
  grades: getColumns(GRADE_COLUMNS),
  invoices: getColumns(INVOICE_COLUMNS),
  payments: getColumns(PAYMENT_COLUMNS),
  fee_profiles: getColumns(FEE_PROFILE_COLUMNS),
  attendance_sessions: getColumns(ATTENDANCE_SESSION_COLUMNS),
  attendance_records: getColumns(ATTENDANCE_RECORD_COLUMNS),
  audit_logs: getColumns(AUDIT_LOG_COLUMNS),
  tenants: getColumns(TENANT_COLUMNS),
  schools: getColumns(SCHOOL_COLUMNS),
  plan_templates: getColumns(PLAN_TEMPLATE_COLUMNS),
  tenant_subscriptions: getColumns(TENANT_SUBSCRIPTION_COLUMNS),
  entitlements: getColumns(ENTITLEMENT_COLUMNS),
  usage_counters: getColumns(USAGE_COUNTER_COLUMNS),
} as const;

/**
 * Get column selection string for a table
 * @param tableName - The table name
 * @returns Column selection string or "*" if table not found (should be replaced)
 */
export function getTableColumns(tableName: string): string {
  const tableKey = tableName.toLowerCase().replace(/[^a-z0-9]/g, '_') as keyof typeof SELECT_COLUMNS;
  return SELECT_COLUMNS[tableKey] || "*";
}

/**
 * Helper to build select query with explicit columns
 * @param query - Supabase query builder
 * @param tableName - Table name
 * @param customColumns - Optional custom column selection
 */
export function selectColumns<T>(
  query: T,
  tableName: string,
  customColumns?: string
): T {
  const columns = customColumns || getTableColumns(tableName);
  if (columns === "*") {
    // Log warning if table not found in mapping
    if (import.meta.env.DEV) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.warn(`[QueryHelper] Table "${tableName}" not in SELECT_COLUMNS mapping. Please add it.`);
      }).catch(() => {
        // Silent fallback - should never happen
      });
    }
  }
  // Type-safe select call on query builder
  type QueryWithSelect = { select: (cols: string) => T };
  return (query as QueryWithSelect).select(columns);
}

