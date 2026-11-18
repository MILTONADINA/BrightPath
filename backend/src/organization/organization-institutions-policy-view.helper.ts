/** Public projection of a policy version (no intent, digest or key columns). */
export interface PolicyRow {
  id: string;
  organization_id: string;
  version_no: number;
  effective_from: Date;
  effective_to: Date | null;
  age_policy: unknown;
  guardian_policy: unknown;
  calendar_policy: unknown;
  grading_policy: unknown;
  attendance_policy: unknown;
  created_at: Date;
}

export function policyView(row: PolicyRow) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    version_no: row.version_no,
    effective_from: row.effective_from,
    effective_to: row.effective_to,
    age_policy: row.age_policy as Record<string, unknown>,
    guardian_policy: row.guardian_policy as Record<string, unknown>,
    calendar_policy: row.calendar_policy as Record<string, unknown>,
    grading_policy: row.grading_policy as Record<string, unknown>,
    attendance_policy: row.attendance_policy as Record<string, unknown>,
    created_at: row.created_at,
  };
}
