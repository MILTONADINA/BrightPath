// PII-clamp + role-gate logic for generate-pdf-report, extracted as pure,
// testable functions (mirrors the authz.ts / authz_test.ts split convention).
//
// SECURITY (R-edge HIGH info-disclosure): generate-pdf-report runs under the
// service-role key (RLS bypassed). The student_list report previously selected
// the raw students row (national_id, date_of_birth, nationality, special_needs,
// guardian_name/email/phone/relationship) and echoed it back to the caller both
// in the JSON `data` blob and a JSON.stringify <pre> dump — so any tenant member
// (student/parent/nurse) could dump every student's PII. Two defenses:
//   1. PII clamp: the DB query selects only id/admission_number/first_name/
//      last_name, and toSafeReportData() is the single choke point deciding what
//      leaves the function (JSON + HTML). Nothing else is ever serialized.
//   2. Fail-closed role gate: only management-tier-or-above callers may run
//      reports at all (see isReportPrivileged).
import { getRoleLevel, MAX_INVITER_LEVEL } from "../_shared/invitation-roles.ts";

/**
 * Fail-closed report-privilege gate. Only management-tier-or-above accounts
 * (admin/school_admin/principal/finance/bursar/exam_officer — all at the
 * MAX_INVITER_LEVEL=35 tier or stronger) may generate institution-wide reports.
 * End users (parent/student) and weaker support staff (nurse, librarian, …) and
 * any unknown role (-> Infinity) are denied.
 */
export function isReportPrivileged(role: string | null | undefined): boolean {
  return getRoleLevel(role) <= MAX_INVITER_LEVEL;
}

/**
 * Fail-closed gate over the caller's user_roles rows. The canonical role source
 * is the user_roles table (the profiles table has NO `role` column), and a
 * caller may hold several roles — they pass if ANY one is report-privileged.
 * Null/empty (no recognised role in this tenant) is denied.
 */
export function anyRolePrivileged(
  roles: ReadonlyArray<{ role: string | null | undefined }> | null | undefined,
): boolean {
  return !!roles?.some((r) => isReportPrivileged(r.role));
}

// Whitelisted row shapes — ONLY these columns ever leave the function (in the
// JSON `data` payload and the rendered HTML). The raw DB rows (which carry PII
// such as national_id, date_of_birth, guardian_* on students) are never echoed.
export type SafeStudentRow = { admission_number: string; name: string };
export type SafeFeeRow = { student: string; amount: number; date: string };
export type SafeAttendanceRow = { student: string; status: string; date: string };
export type SafeGradeRow = { student: string; subject: string; grade: string };
export type SafeFinancialSummary = {
  total_invoices: number;
  total_amount: number;
  total_paid: number;
  outstanding: number;
};
export type SafeReportData =
  | SafeStudentRow[]
  | SafeFeeRow[]
  | SafeAttendanceRow[]
  | SafeGradeRow[]
  | SafeFinancialSummary;

type StudentRef = { first_name?: string; last_name?: string } | null;
function studentName(ref: StudentRef): string {
  if (!ref) return "Unknown";
  return `${ref.first_name ?? ""} ${ref.last_name ?? ""}`.trim() || "Unknown";
}

/**
 * Project the raw query result down to a whitelisted, PII-free shape per report
 * type. This is the single choke point that decides what data is allowed to
 * leave the function — both in the JSON response and the rendered HTML. Any
 * column not listed here (national_id, date_of_birth, guardian_*, …) is dropped.
 */
export function toSafeReportData(type: string, raw: unknown): SafeReportData {
  switch (type) {
    case "student_list": {
      const rows = Array.isArray(raw) ? raw : [];
      return rows.map((r) => {
        const row = r as {
          admission_number?: string;
          first_name?: string;
          last_name?: string;
        };
        return {
          admission_number: row.admission_number ?? "",
          name: `${row.first_name ?? ""} ${row.last_name ?? ""}`.trim(),
        };
      });
    }
    case "fee_collection": {
      const rows = Array.isArray(raw) ? raw : [];
      return rows.map((r) => {
        const row = r as {
          amount?: number;
          created_at?: string;
          invoice?: { student?: StudentRef } | null;
        };
        return {
          student: studentName(row.invoice?.student ?? null),
          amount: Number(row.amount) || 0,
          date: row.created_at ?? "",
        };
      });
    }
    case "attendance": {
      const rows = Array.isArray(raw) ? raw : [];
      return rows.map((r) => {
        const row = r as { status?: string; date?: string; student?: StudentRef };
        return {
          student: studentName(row.student ?? null),
          status: row.status ?? "",
          date: row.date ?? "",
        };
      });
    }
    case "grades": {
      const rows = Array.isArray(raw) ? raw : [];
      return rows.map((r) => {
        const row = r as {
          letter_grade?: string;
          student?: StudentRef;
          subject?: { name?: string } | null;
        };
        return {
          student: studentName(row.student ?? null),
          subject: row.subject?.name ?? "Unknown",
          grade: row.letter_grade ?? "N/A",
        };
      });
    }
    case "financial": {
      const s = (raw as SafeFinancialSummary | null) ?? {
        total_invoices: 0,
        total_amount: 0,
        total_paid: 0,
        outstanding: 0,
      };
      return {
        total_invoices: Number(s.total_invoices) || 0,
        total_amount: Number(s.total_amount) || 0,
        total_paid: Number(s.total_paid) || 0,
        outstanding: Number(s.outstanding) || 0,
      };
    }
    default:
      return [];
  }
}
