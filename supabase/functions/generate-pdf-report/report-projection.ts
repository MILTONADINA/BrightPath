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
import {
  getRoleLevel,
  MAX_INVITER_LEVEL,
} from "../_shared/invitation-roles.ts";
import {
  decimalMinorUnits,
  type DecimalMoneyString,
} from "../_shared/exact-money.ts";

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
export type SafeFeeRow = {
  student: string;
  amount: DecimalMoneyString;
  currency: string;
  date: string;
};
export type SafeAttendanceRow = {
  student: string;
  status: string;
  date: string;
};
export type SafeGradeRow = { student: string; subject: string; grade: string };
export type SafeFinancialSummary = {
  currency: string;
  total_invoices: number;
  total_amount: string;
  total_paid: string;
  outstanding: string;
};
export type SafeReportData =
  | SafeStudentRow[]
  | SafeFeeRow[]
  | SafeAttendanceRow[]
  | SafeGradeRow[]
  | SafeFinancialSummary[];

type StudentRef = { first_name?: string; last_name?: string } | null;
export const FINANCIAL_REPORT_INVOICE_STATUSES = [
  "pending",
  "partial",
  "paid",
  "overdue",
] as const;

const financialInvoiceStatuses = new Set<string>(
  FINANCIAL_REPORT_INVOICE_STATUSES,
);

function studentName(ref: StudentRef): string {
  if (!ref) return "Unknown";
  return `${ref.first_name ?? ""} ${ref.last_name ?? ""}`.trim() || "Unknown";
}

function moneyCents(value: unknown): bigint {
  return decimalMinorUnits(value) ?? 0n;
}

function formatMoneyCents(value: bigint): string {
  const sign = value < 0n ? "-" : "";
  const absolute = value < 0n ? -value : value;
  return `${sign}${absolute / 100n}.${
    String(absolute % 100n).padStart(2, "0")
  }`;
}

function netCompletedPaymentAmount(row: {
  amount?: unknown;
  metadata?: unknown;
}): DecimalMoneyString {
  const captured = moneyCents(row.amount) > 0n ? moneyCents(row.amount) : 0n;
  const metadata = typeof row.metadata === "object" && row.metadata !== null &&
      !Array.isArray(row.metadata)
    ? row.metadata as Record<string, unknown>
    : {};
  const refundCents = [
    metadata.refunded_amount,
    metadata.manual_refunded_amount,
  ].reduce<bigint>(
    (sum, value) => {
      const cents = moneyCents(value);
      return sum + (cents > 0n ? cents : 0n);
    },
    0n,
  );
  const net = captured - (captured < refundCents ? captured : refundCents);
  return formatMoneyCents(net);
}

function currencyCode(value: unknown): string {
  const normalized = typeof value === "string"
    ? value.trim().toUpperCase()
    : "";
  return /^[A-Z]{3}$/.test(normalized) ? normalized : "UNSPECIFIED";
}

function summarizeFinancialRows(rows: unknown[]): SafeFinancialSummary[] {
  const summaries = new Map<
    string,
    { totalCents: bigint; paidCents: bigint; count: number }
  >();
  for (const raw of rows) {
    const row = raw as {
      status?: string;
      deleted_at?: unknown;
      total_amount?: unknown;
      amount_paid?: unknown;
      currency?: unknown;
    };
    if (
      row.deleted_at != null ||
      !financialInvoiceStatuses.has(row.status ?? "")
    ) continue;
    const currency = currencyCode(row.currency);
    const summary = summaries.get(currency) ?? {
      totalCents: 0n,
      paidCents: 0n,
      count: 0,
    };
    summary.count += 1;
    summary.totalCents += moneyCents(row.total_amount);
    summary.paidCents += moneyCents(row.amount_paid);
    summaries.set(currency, summary);
  }
  return [...summaries.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([currency, summary]) => ({
      currency,
      total_invoices: summary.count,
      total_amount: formatMoneyCents(summary.totalCents),
      total_paid: formatMoneyCents(summary.paidCents),
      outstanding: formatMoneyCents(summary.totalCents - summary.paidCents),
    }));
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
      return rows.filter((r) => {
        const row = r as { status?: string; deleted_at?: unknown };
        return row.status === "completed" && row.deleted_at == null;
      }).map((r) => {
        const row = r as {
          amount?: unknown;
          currency?: unknown;
          metadata?: unknown;
          payment_date?: string;
          created_at?: string;
          student?: StudentRef;
          invoice?: { student?: StudentRef } | null;
        };
        return {
          student: studentName(row.student ?? row.invoice?.student ?? null),
          amount: netCompletedPaymentAmount(row),
          // Amounts are meaningful only with their row currency. The old
          // projection dropped this column and made KES 500 indistinguishable
          // from USD 500 in the returned official report.
          currency: currencyCode(row.currency),
          // `payment_date` FIRST, and as a calendar day.
          //
          // This read `created_at ?? payment_date`, i.e. the RECORDING instant
          // in preference to the payment day — while the report itself is
          // filtered and ordered by `payment_date`. A bursar entering a cash
          // payment received on the 1st on the 20th produced a row that the
          // report selected for the 1st and then printed as
          // "2026-08-20T09:12:33.123456+00:00": a date outside the requested
          // window, and a raw instant where a calendar date belongs.
          date: (row.payment_date ?? row.created_at ?? "").slice(0, 10),
        };
      });
    }
    case "attendance": {
      const rows = Array.isArray(raw) ? raw : [];
      return rows.map((r) => {
        const row = r as {
          status?: string;
          date?: string;
          student?: StudentRef;
          attendance_record?: { date?: string } | Array<{ date?: string }>;
        };
        const record = Array.isArray(row.attendance_record)
          ? row.attendance_record[0]
          : row.attendance_record;
        return {
          student: studentName(row.student ?? null),
          status: row.status ?? "",
          date: record?.date ?? row.date ?? "",
        };
      }).sort((left, right) => right.date.localeCompare(left.date));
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
      if (Array.isArray(raw)) return summarizeFinancialRows(raw);
      const s = (raw as Record<string, unknown> | null) ?? {
        currency: "UNSPECIFIED",
        total_invoices: 0,
        total_amount: "0.00",
        total_paid: "0.00",
        outstanding: "0.00",
      };
      return [{
        currency: currencyCode(s.currency),
        total_invoices: Number(s.total_invoices) || 0,
        total_amount: formatMoneyCents(moneyCents(s.total_amount)),
        total_paid: formatMoneyCents(moneyCents(s.total_paid)),
        outstanding: formatMoneyCents(moneyCents(s.outstanding)),
      }];
    }
    default:
      return [];
  }
}
