// Edge Function: Generate PDF Report (Generic)
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import {
  academicReportScope,
  attendanceReportScope,
  financeReportScope,
} from "./report-authz.ts";
import {
  anyRolePrivileged,
  FINANCIAL_REPORT_INVOICE_STATUSES,
  type SafeAttendanceRow,
  type SafeFeeRow,
  type SafeFinancialSummary,
  type SafeGradeRow,
  type SafeReportData,
  type SafeStudentRow,
  toSafeReportData,
} from "./report-projection.ts";
import {
  fetchStableReportRows,
  type FinanceReportFilters,
  parseFinanceReportFilters,
  ReportSnapshotChangedError,
} from "./report-query.ts";
import {
  boundedPageLoader,
  MaterializationLimitExceededError,
} from "../_shared/materialization-limit.ts";

interface ReportRequest {
  type:
    | "fee_collection"
    | "student_list"
    | "attendance"
    | "grades"
    | "financial";
  filters?: Record<string, unknown>;
  format?: "html" | "pdf";
}

interface ReportHandlerDependencies {
  createClient: typeof createClient;
  now: () => Date;
  resolveCaller: typeof resolveCallerTenant;
}

class ReportDependencyUnavailableError extends Error {}

export function formatTenantReportTimestamp(
  at: Date,
  timeZone: string,
): string {
  const rendered = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(at);
  return `${rendered} (${timeZone})`;
}

/** A 403 in the shape every branch of this function already returns. */
function denyReport(req: Request, error: string): Response {
  return new Response(JSON.stringify({ error }), {
    status: 403,
    headers: {
      ...corsHeaders(req.headers.get("origin")),
      "Content-Type": "application/json",
    },
  });
}

export function createGeneratePdfReportHandler(
  overrides: Partial<ReportHandlerDependencies> = {},
) {
  const dependencies: ReportHandlerDependencies = {
    createClient,
    now: () => new Date(),
    resolveCaller: resolveCallerTenant,
    ...overrides,
  };

  return async (req: Request) => {
    if (req.method === "OPTIONS") {
      return new Response("ok", {
        headers: corsHeaders(req.headers.get("origin")),
      });
    }

    try {
      const caller = await dependencies.resolveCaller(req);
      if ("error" in caller) {
        return new Response(JSON.stringify({ error: caller.error }), {
          status: caller.status,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }

      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const serviceClient = dependencies.createClient(
        supabaseUrl,
        supabaseServiceKey,
        { auth: { autoRefreshToken: false, persistSession: false } },
      );

      // The shared direct-Edge boundary already verified account lock/disabled
      // status, active tenant lifecycle, and exact/cutoff session revocation.
      const user = { id: caller.userId };
      const profile = { tenant_id: caller.tenantId };

      // Resolve the caller's role(s) from the canonical user_roles table, scoped
      // to their tenant. This database client deliberately has no caller JWT and
      // therefore runs as service_role (RLS bypassed), so this in-code check is
      // the only authZ backstop. Without
      // a role gate any tenant member (student/parent/nurse) could POST
      // {"type":"student_list"} and dump every student's PII — a same-tenant
      // info-disclosure hole. Mirror the bulk-create-users role-gate convention.
      const { data: callerRoles, error: callerRolesError } = await serviceClient
        .from("user_roles")
        // organization_id comes along because user_roles rows are SCHOOL-scoped
        // and a tenant holds many schools: the academic gate has to prove the
        // caller's scope covers this school.
        .select("role, organization_id")
        .eq("user_id", user.id)
        .eq("tenant_id", profile.tenant_id);

      if (callerRolesError) throw callerRolesError;

      const { data: tenant, error: tenantError } = await serviceClient
        .from("tenants")
        .select("timezone")
        .eq("id", profile.tenant_id)
        .maybeSingle();
      if (
        tenantError || typeof tenant?.timezone !== "string" ||
        tenant.timezone.trim() === ""
      ) {
        throw new ReportDependencyUnavailableError(
          "Unable to resolve tenant timezone",
        );
      }
      const tenantTimezone = tenant.timezone.trim();
      try {
        formatTenantReportTimestamp(dependencies.now(), tenantTimezone);
      } catch {
        throw new ReportDependencyUnavailableError(
          "Unable to resolve tenant timezone",
        );
      }

      // Coarse fail-closed gate: end users (parent/student) and weak support
      // staff never reach any report. This is a FLOOR, not the authorization —
      // it is a hierarchy LEVEL comparison, so bursar/finance/exam_officer/
      // professor/vendor and every other role at or above rank 35 pass it. Each
      // branch below applies the capability its data actually requires; the
      // attendance branch has done so since the get-attendance-report fix, and
      // the academic and money branches now do too.
      if (!anyRolePrivileged(callerRoles)) {
        return new Response(
          JSON.stringify({
            error: "Insufficient privilege to generate reports",
          }),
          {
            status: 403,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }

      const body: ReportRequest = await req.json();
      const { type, filters = {}, format = "html" } = body;
      if (format !== "html") {
        return new Response(
          JSON.stringify({ error: "Unsupported report format; use html" }),
          {
            status: 400,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }

      let financeFilters: FinanceReportFilters | null = null;
      if (type === "fee_collection" || type === "financial") {
        const parsed = parseFinanceReportFilters(filters);
        if (!parsed.ok) {
          return new Response(JSON.stringify({ error: parsed.error }), {
            status: 400,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          });
        }
        financeFilters = parsed.filters;
      }

      let reportData: unknown;
      let reportTitle = "";

      switch (type) {
        case "fee_collection": {
          // Money reports need the FINANCE mandate, not a rank: a dean or an
          // exam officer out-ranks MAX_INVITER_LEVEL and has no business
          // reading the school's collections.
          const scope = financeReportScope(callerRoles);
          if (!scope) {
            return denyReport(
              req,
              "Insufficient privilege to read finance reports",
            );
          }
          reportTitle = "Fee Collection Report";
          const filters = financeFilters!;
          const fees = await fetchStableReportRows(
            boundedPageLoader((from, to) => {
              let query = serviceClient
                .from("payments")
                .select(
                  `
                id, amount, currency, metadata, status, deleted_at, payment_date, created_at,
                student:students!inner(first_name, last_name, tenant_id)
              `,
                )
                .eq("tenant_id", profile.tenant_id)
                .eq("student.tenant_id", profile.tenant_id)
                .eq("status", "completed")
                .is("deleted_at", null);
              // user_roles are school-scoped. The service-role client bypasses
              // RLS, so the SAME finance role row that grants this report must
              // constrain the students whose payments can leave the function.
              if (!scope.tenantWide) {
                query = query.in(
                  "student.organization_id",
                  scope.organizationIds,
                );
              }
              if (filters.studentId) {
                query = query.eq("student_id", filters.studentId);
              }
              if (filters.startDate) {
                query = query.gte("payment_date", filters.startDate);
              }
              if (filters.endDate) {
                query = query.lte("payment_date", filters.endDate);
              }
              return query
                .order("payment_date", { ascending: false })
                .order("id", { ascending: false })
                .range(from, to);
            }, "Fee collection report"),
          );
          reportData = fees;
          break;
        }

        case "student_list": {
          // The roster is a student record: it needs the academic-records
          // capability AND the caller's school scope, exactly as the
          // report-card route requires. bursar/finance/vendor are refused.
          const scope = academicReportScope(callerRoles);
          if (!scope) {
            return denyReport(
              req,
              "Insufficient privilege to read student records",
            );
          }
          reportTitle = "Student List Report";
          // PII clamp (R-edge): identity-only projection + soft-delete filter.
          // NEVER select('*') here — the raw students row carries national_id,
          // date_of_birth, nationality, special_needs, guardian_* etc. and this
          // report's payload is returned to the caller. Only id + admission_number
          // + first/last name leave the function.
          const students = await fetchStableReportRows(
            boundedPageLoader((from, to) => {
              let query = serviceClient
                .from("students")
                .select("id, admission_number, first_name, last_name")
                .eq("tenant_id", profile.tenant_id)
                .is("deleted_at", null);
              if (!scope.tenantWide) {
                query = query.in("organization_id", scope.organizationIds);
              }
              return query
                .order("last_name", { ascending: true })
                .order("id", { ascending: true })
                .range(from, to);
            }, "Student list report"),
          );
          reportData = students;
          break;
        }

        case "attendance": {
          // The attendance projection returns student NAMES plus per-student
          // attendance history, tenant-scoped only. The generic report-privilege
          // gate above is a hierarchy LEVEL comparison, so bursar/finance/
          // vendor/professor and every other level-35 role passed it — the exact
          // leak that was closed in get-attendance-report while this sibling kept
          // it live behind a different URL. Attendance needs the attendance
          // mandate, not a rank.
          const scope = attendanceReportScope(callerRoles);
          if (!scope) {
            return new Response(
              JSON.stringify({
                error: "Insufficient privilege to read attendance reports",
              }),
              {
                status: 403,
                headers: {
                  ...corsHeaders(req.headers.get("origin")),
                  "Content-Type": "application/json",
                },
              },
            );
          }
          reportTitle = "Attendance Report";
          // Current attendance marking persists one parent attendance_records row
          // per class/day and one attendance_entries row per student. Page the
          // canonical child rows instead of the unwritten legacy `attendance`
          // table, and scope every joined table because this client bypasses RLS.
          const attendance = await fetchStableReportRows(
            boundedPageLoader((from, to) => {
              let query = serviceClient
                .from("attendance_entries")
                .select(
                  `
                id,
                status,
                student:students!inner(first_name, last_name),
                attendance_record:attendance_records!inner(date)
              `,
                )
                .eq("tenant_id", profile.tenant_id)
                .eq("student.tenant_id", profile.tenant_id)
                .eq("attendance_record.tenant_id", profile.tenant_id);
              if (!scope.tenantWide) {
                query = query.in(
                  "student.organization_id",
                  scope.organizationIds,
                );
              }
              return query
                .order("id", { ascending: true })
                .range(from, to);
            }, "Attendance report"),
          );
          reportData = attendance;
          break;
        }

        case "grades": {
          const scope = academicReportScope(callerRoles);
          if (!scope) {
            return denyReport(
              req,
              "Insufficient privilege to read student records",
            );
          }
          reportTitle = "Grades Report";
          const grades = await fetchStableReportRows(
            boundedPageLoader((from, to) => {
              let query = serviceClient
                .from("grades")
                .select(
                  `
              *,
              student:students!inner(first_name, last_name),
              subject:subjects!inner(name, tenant_id)
            `,
                )
                .eq("tenant_id", profile.tenant_id)
                .eq("student.tenant_id", profile.tenant_id)
                .eq("subject.tenant_id", profile.tenant_id)
                // Exclude soft-deleted (tombstoned) grades — a corrected/removed grade
                // must not appear on the official Grades Report (mirrors the
                // student_list case + generate-student-report).
                .is("deleted_at", null);
              if (!scope.tenantWide) {
                query = query.in(
                  "student.organization_id",
                  scope.organizationIds,
                );
              }
              return query
                .order("created_at", { ascending: false })
                .order("id", { ascending: false })
                .range(from, to);
            }, "Grades report"),
          );
          reportData = grades;
          break;
        }

        case "financial": {
          const scope = financeReportScope(callerRoles);
          if (!scope) {
            return denyReport(
              req,
              "Insufficient privilege to read finance reports",
            );
          }
          reportTitle = "Financial Summary";
          const filters = financeFilters!;
          // Query and projector both enforce the real invoice-ledger set. The
          // projector remains a defense if a future query accidentally widens.
          const invoices = await fetchStableReportRows(
            boundedPageLoader((from, to) => {
              let query = serviceClient
                .from("invoices")
                .select(
                  "id, student_id, issue_date, status, deleted_at, total_amount, amount_paid, currency, student:students!inner(id)",
                )
                .eq("tenant_id", profile.tenant_id)
                .eq("student.tenant_id", profile.tenant_id)
                .in("status", [...FINANCIAL_REPORT_INVOICE_STATUSES])
                .is("deleted_at", null);
              if (!scope.tenantWide) {
                query = query.in(
                  "student.organization_id",
                  scope.organizationIds,
                );
              }
              if (filters.studentId) {
                query = query.eq("student_id", filters.studentId);
              }
              if (filters.startDate) {
                query = query.gte("issue_date", filters.startDate);
              }
              if (filters.endDate) {
                query = query.lte("issue_date", filters.endDate);
              }
              return query
                .order("issue_date", { ascending: false })
                .order("id", { ascending: false })
                .range(from, to);
            }, "Financial summary report"),
          );
          reportData = invoices;
          break;
        }

        default:
          return new Response(
            JSON.stringify({ error: "Invalid report type" }),
            {
              status: 400,
              headers: {
                ...corsHeaders(req.headers.get("origin")),
                "Content-Type": "application/json",
              },
            },
          );
      }

      // Whitelist the payload before it leaves the function: only the columns we
      // explicitly render are returned. This prevents the raw students/payments/
      // grades rows (and any PII columns) from being echoed back in `data`.
      const safeData = toSafeReportData(type, reportData);
      const generatedAt = dependencies.now();
      const reportHtml = generateReportHtml(
        reportTitle,
        type,
        safeData,
        generatedAt,
        tenantTimezone,
      );

      return new Response(
        JSON.stringify({
          success: true,
          title: reportTitle,
          reportHtml,
          data: safeData,
          generated_at: generatedAt.toISOString(),
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    } catch (error) {
      // INV-TRUTH-006: a report that would materialise past the ceiling is a
      // STATED refusal, not an outage and not a silently truncated answer.
      if (error instanceof MaterializationLimitExceededError) {
        return new Response(
          JSON.stringify({ error: error.publicMessage }),
          {
            status: 413,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      if (error instanceof ReportDependencyUnavailableError) {
        return new Response(
          JSON.stringify({
            error: "Report configuration is temporarily unavailable",
          }),
          {
            status: 503,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      if (error instanceof ReportSnapshotChangedError) {
        return new Response(
          JSON.stringify({
            error: "Report data changed during generation; please retry",
          }),
          {
            status: 503,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      console.error("Report generation error:", error);
      return new Response(
        JSON.stringify({ error: "Generation failed" }),
        {
          status: 500,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
  };
}

export const handleGeneratePdfReport = createGeneratePdfReportHandler();

if (import.meta.main) {
  serve(handleGeneratePdfReport);
}

/** Escape a value for safe interpolation into the returned HTML document. */
function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Render a whitelisted, escaped HTML table per report type — no raw row dump. */
function renderReportBody(type: string, data: SafeReportData): string {
  const table = (head: string, body: string): string =>
    `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;

  if (type === "student_list") {
    const rows = data as SafeStudentRow[];
    return table(
      "<th>Admission No</th><th>Name</th>",
      rows
        .map(
          (r) =>
            `<tr><td>${escapeHtml(r.admission_number)}</td><td>${
              escapeHtml(r.name)
            }</td></tr>`,
        )
        .join("") || `<tr><td colspan="2">No records</td></tr>`,
    );
  }
  if (type === "fee_collection") {
    const rows = data as SafeFeeRow[];
    return table(
      "<th>Student</th><th>Amount</th><th>Currency</th><th>Date</th>",
      rows
        .map(
          (r) =>
            `<tr><td>${escapeHtml(r.student)}</td><td>${
              escapeHtml(r.amount)
            }</td><td>${escapeHtml(r.currency)}</td><td>${
              escapeHtml(r.date)
            }</td></tr>`,
        )
        .join("") || `<tr><td colspan="4">No records</td></tr>`,
    );
  }
  if (type === "attendance") {
    const rows = data as SafeAttendanceRow[];
    return table(
      "<th>Student</th><th>Status</th><th>Date</th>",
      rows
        .map(
          (r) =>
            `<tr><td>${escapeHtml(r.student)}</td><td>${
              escapeHtml(r.status)
            }</td><td>${escapeHtml(r.date)}</td></tr>`,
        )
        .join("") || `<tr><td colspan="3">No records</td></tr>`,
    );
  }
  if (type === "grades") {
    const rows = data as SafeGradeRow[];
    return table(
      "<th>Student</th><th>Subject</th><th>Grade</th>",
      rows
        .map(
          (r) =>
            `<tr><td>${escapeHtml(r.student)}</td><td>${
              escapeHtml(r.subject)
            }</td><td>${escapeHtml(r.grade)}</td></tr>`,
        )
        .join("") || `<tr><td colspan="3">No records</td></tr>`,
    );
  }
  // financial
  const rows = data as SafeFinancialSummary[];
  return table(
    "<th>Currency</th><th>Total Invoices</th><th>Total Amount</th><th>Total Paid</th><th>Outstanding</th>",
    rows.map((s) =>
      `<tr><td>${escapeHtml(s.currency)}</td><td>${
        escapeHtml(s.total_invoices)
      }</td><td>${escapeHtml(s.total_amount)}</td><td>${
        escapeHtml(s.total_paid)
      }</td><td>${escapeHtml(s.outstanding)}</td></tr>`
    ).join("") || `<tr><td colspan="5">No records</td></tr>`,
  );
}

function generateReportHtml(
  title: string,
  type: string,
  data: SafeReportData,
  generatedAt: Date,
  tenantTimezone: string,
): string {
  const recordCount = Array.isArray(data) ? data.length : "N/A";
  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; }
    h1 { color: #2563eb; border-bottom: 2px solid #e5e7eb; padding-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    th { background-color: #f8f9fa; }
    .meta { color: #666; font-size: 12px; margin-bottom: 20px; }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <p class="meta">Generated: ${
    escapeHtml(formatTenantReportTimestamp(generatedAt, tenantTimezone))
  }</p>
  <p>Report Type: ${escapeHtml(type)}</p>
  <p>Records: ${escapeHtml(recordCount)}</p>
  ${renderReportBody(type, data)}
</body>
</html>
  `;
}
