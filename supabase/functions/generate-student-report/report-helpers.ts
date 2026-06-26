// Pure helpers for generate-student-report. Extracted so the schema-correct
// role resolution and student-name projection are unit-testable without the
// network/serve() shell.
import { isReportPrivileged } from "../generate-pdf-report/report-projection.ts";

export interface UserRoleRow {
  role: string | null | undefined;
}

// Roles live in the canonical `user_roles` table (the `profiles` table has NO
// `role` column). Pick the caller's most privileged role so the downstream
// isReportPrivileged() gate reflects their highest authority; fall back to the
// first held role, then null (fail-closed).
export function selectCallerRole(
  callerRoles: UserRoleRow[] | null | undefined,
): string | null {
  const rows = callerRoles ?? [];
  const privileged = rows.find((r) => isReportPrivileged(r.role));
  if (privileged?.role) return privileged.role;
  return rows[0]?.role ?? null;
}

export interface StudentNameSource {
  first_name?: string | null;
  last_name?: string | null;
  profile?: { full_name?: string | null } | null;
}

// Name lives on the students row itself (first_name/last_name). The embedded
// `profiles` row only carries full_name/email (no first_name/last_name columns
// — embedding them PostgREST-42703'd and 404'd the whole report). Build from
// the student columns and fall back to the profile's full_name.
export function buildStudentName(student: StudentNameSource): string {
  const fromStudent = `${student.first_name || ""} ${
    student.last_name || ""
  }`.trim();
  return fromStudent || student.profile?.full_name || "";
}
