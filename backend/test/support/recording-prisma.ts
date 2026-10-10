/**
 * Records which Prisma models a code path touches, so a behaviour spec can
 * assert what a path does NOT touch (feature 43: ordinary staff paths must not
 * create or alter work, time, leave or assessment records).
 */
export const FEATURE_43_TABLES = [
  'employment_term_versions',
  'employment_notice_acknowledgements',
  'work_schedule_versions',
  'capture_capabilities',
  'time_observations',
  'timesheets',
  'timesheet_versions',
  'leave_policy_versions',
  'leave_request_versions',
  'leave_decisions',
  'leave_balance_ledger',
  'leave_evidence',
  'manual_emergency_leave_records',
  'performance_criteria_versions',
  'performance_assessments',
  'performance_assessment_versions',
  'performance_responses',
  'payroll_time_inputs',
  'staff_leave_requests',
  'staff_leave_balances',
] as const;

export function recordAccess<T extends object>(
  target: T,
): { proxy: T; touched: Set<string> } {
  const touched = new Set<string>();
  const proxy = new Proxy(target, {
    get(obj, prop, receiver) {
      if (typeof prop === 'string') touched.add(prop);
      return Reflect.get(obj, prop, receiver) as unknown;
    },
  });
  return { proxy, touched };
}

/** The feature 43 tables a recorded path touched (expected to be none). */
export function touchedFeature43(touched: Set<string>): string[] {
  return FEATURE_43_TABLES.filter((t) => touched.has(t));
}
