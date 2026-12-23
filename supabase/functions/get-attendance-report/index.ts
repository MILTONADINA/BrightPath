import { serve } from "../_shared/release-contained-serve.ts";
import { createClient } from "npm:@supabase/supabase-js@2.108.1";

import { corsHeaders } from "../_shared/cors.ts";
import { CURRENT_ENROLLMENT_STATUSES } from "../_shared/enrollment-status.ts";
import {
  CORRECTIONS_EMBED,
  CORRECTIONS_TENANT,
  type MarkRow,
  withEffectiveMark,
} from "../_shared/attendance-effective-mark.ts";
import { MaterializationLimitExceededError } from "../_shared/materialization-limit.ts";
import {
  fetchAllStableKeysetRows,
  fetchAllStableKeysetRowsByIdBatches,
} from "../_shared/paginated-read.ts";
import { parseReportDateWindow } from "../_shared/report-date-window.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import {
  hasAttendanceReportPrivilege,
  hasOrganizationScopedAttendanceAccess,
  resolveSectionOrganizationId,
} from "./authz.ts";

interface AttendanceReportDependencies {
  createClient: typeof createClient;
  resolveCallerTenant: typeof resolveCallerTenant;
}

export function createAttendanceReportHandler(
  overrides: Partial<AttendanceReportDependencies> = {},
) {
  const dependencies: AttendanceReportDependencies = {
    createClient,
    resolveCallerTenant,
    ...overrides,
  };

  return async (req: Request) => {
    if (req.method === "OPTIONS") {
      return new Response("ok", {
        headers: corsHeaders(req.headers.get("origin")),
      });
    }

    try {
      // SECURITY (R6-12): a service-role edge function bypasses RLS, so the only
      // tenant-isolation layer is this code. Validate the caller's JWT and derive
      // their tenant from their profile — NEVER trust body.school_id / class_section_id
      // for authorization. Without this, any authenticated tenant-A user can POST a
      // tenant-B class_section_id and read that class's student names + attendance.
      const caller = await dependencies.resolveCallerTenant(req);
      if ("error" in caller) {
        return new Response(
          JSON.stringify({ success: false, error: caller.error }),
          {
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
            status: caller.status,
          },
        );
      }
      const tenantId = caller.tenantId;

      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = dependencies.createClient(supabaseUrl, supabaseKey);

      // SECURITY (R-edge HIGH read-IDOR): tenant-membership alone is NOT enough —
      // any tenant member (student/parent/nurse) could enumerate a class_section_id
      // and read the full roster + attendance of any class. Fail-closed: fetch the
      // caller's role(s) from the canonical `user_roles` table (the `profiles` table
      // has NO `role` column — selecting it errors 42703 and denied EVERYONE) scoped
      // to user + tenant, and deny unless at least one role holds the ATTENDANCE-
      // REPORTING capability (ATTENDANCE_REPORT_STAFF_ROLES — an explicit allowlist,
      // NOT `getRoleLevel(role) <= 35`, which handed the roster to every role ranked
      // at or above the invitation ceiling: bursar/finance/vendor/professor/…).
      // Unknown roles / query errors -> denied.
      // FOLLOWUP: teachers hold no blanket grant here on purpose — admit them only
      // through a per-section assignment check (class_teacher_id / timetable), never
      // by adding the role to the tenant-wide allowlist.
      //
      // `organization_id` is selected too: role rows are organization-scoped, and
      // the second gate below (after the section's owning organization is known)
      // stops an organization-A principal from reading organization B's roster
      // inside the same multi-school tenant.
      const { data: callerRoles, error: rolesError } = await supabase
        .from("user_roles")
        .select("role, organization_id")
        .eq("user_id", caller.userId)
        .eq("tenant_id", tenantId);

      if (rolesError) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Could not verify permissions; please retry",
          }),
          {
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
            status: 503,
          },
        );
      }

      if (!hasAttendanceReportPrivilege(callerRoles, false)) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Insufficient privilege to read class attendance reports",
          }),
          {
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
            status: 403,
          },
        );
      }

      // Read params from POST body
      const body = await req.json().catch(() => ({}));
      const classSectionId = body.class_section_id;

      if (!classSectionId || !body.start_date || !body.end_date) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "class_section_id, start_date, and end_date are required",
          }),
          {
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
            status: 400,
          },
        );
      }

      // INV-TRUTH-006: the date window is the ONLY dimension of this read that
      // grows without bound, and it came straight from the request body through
      // a presence check into `.gte("attendance_records.date", startDate)`. A
      // widened range ({"start_date":"1900-01-01","end_date":"2999-12-31"})
      // therefore drove the exhaustive pager below with a caller-chosen total.
      // Validate the shape and bound the span BEFORE any row is read; the
      // materialisation ceiling inside fetchAllStableKeysetRows is the backstop,
      // not the plan.
      const dateWindow = parseReportDateWindow(body.start_date, body.end_date);
      if (!dateWindow.ok) {
        return new Response(
          JSON.stringify({ success: false, error: dateWindow.error }),
          {
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
            status: 400,
          },
        );
      }
      const { startDate, endDate } = dateWindow;

      // 0. Authorize: the requested class section MUST belong to the caller's tenant.
      //    404 (not 403) so we never leak the existence of another tenant's section.
      //    The parent class is embedded to learn the OWNING ORGANIZATION (school):
      //    class_sections has no organization_id, classes does.
      const { data: section, error: sectionError } = await supabase
        .from("class_sections")
        .select("id, class_id, classes(organization_id, tenant_id)")
        .eq("id", classSectionId)
        .eq("tenant_id", tenantId)
        .maybeSingle();

      if (sectionError) throw sectionError;

      if (!section) {
        return new Response(
          JSON.stringify({ success: false, error: "Class section not found" }),
          {
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
            status: 404,
          },
        );
      }

      // SECURITY (R-edge HIGH cross-organization read): tenant membership plus an
      // attendance-capable role is NOT enough in a multi-school tenant. A role row
      // bound to organization A must not read organization B's roster + attendance.
      // Only an explicitly tenant-wide role row (organization_id NULL) keeps
      // tenant-wide reach; an org-bound row must match the section's organization,
      // which is re-derived from the parent class rather than trusted from input.
      const sectionOrganizationId = resolveSectionOrganizationId(
        section,
        tenantId,
      );
      if (
        !hasOrganizationScopedAttendanceAccess(
          callerRoles,
          sectionOrganizationId,
        )
      ) {
        return new Response(
          JSON.stringify({
            success: false,
            error:
              "Insufficient privilege to read this class section's attendance report",
          }),
          {
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
            status: 403,
          },
        );
      }

      // 1. Get students in the class (tenant-scoped, honor soft-delete)
      const enrollments = await fetchAllStableKeysetRows(
        (afterId, createdAtCutoff, pageSize) => {
          let query = supabase
            .from("student_enrollments")
            .select("id, student_id, students(id, profile_id)")
            .eq("class_section_id", classSectionId)
            .eq("tenant_id", tenantId)
            .in("status", [...CURRENT_ENROLLMENT_STATUSES])
            .is("deleted_at", null)
            .lte("created_at", createdAtCutoff);
          if (afterId !== null) query = query.gt("id", afterId);
          return query.order("id", { ascending: true }).limit(pageSize);
        },
        { pageSize: 500, context: "Class attendance enrollment roster" },
      );

      const studentIds = enrollments.map((e: any) => e.student_id);
      const profileIds = enrollments
        .map((e: any) => e.students?.profile_id)
        .filter(Boolean) as string[];

      // 2. Get student profiles (tenant-scoped)
      const profiles = await fetchAllStableKeysetRowsByIdBatches(
        profileIds,
        (batchIds, afterId, createdAtCutoff, pageSize) => {
          let query = supabase
            .from("profiles")
            .select("id, full_name")
            .in("id", batchIds)
            .eq("tenant_id", tenantId)
            .or(`created_at.is.null,created_at.lte.${createdAtCutoff}`);
          if (afterId !== null) query = query.gt("id", afterId);
          return query.order("id", { ascending: true }).limit(pageSize);
        },
        100,
        { pageSize: 500, context: "Class attendance student profiles" },
      );

      const profileMap: Record<string, string> = {};
      for (const p of profiles) {
        profileMap[p.id] = p.full_name;
      }

      // 3. Get per-student attendance (tenant-scoped, date-windowed).
      //    The per-student present/absent/late status lives in attendance_entries
      //    (student_id + status). attendance_records is the per-class/day roster
      //    HEADER (class_id, date, status='draft') — it has NO student_id. We read
      //    entries scoped to this section's class_id and the `date` window via an
      //    inner-embed on the parent record. If the section has no class_id there
      //    can be no attendance, so we short-circuit to an empty result.
      const attendanceEntries = studentIds.length > 0 && section.class_id
        ? await fetchAllStableKeysetRowsByIdBatches(
          studentIds,
          (batchIds, afterId, createdAtCutoff, pageSize) => {
            let query = supabase
              .from("attendance_entries")
              .select(
                `id, student_id, status, organization_id, ${CORRECTIONS_EMBED}, attendance_records!inner(class_id, date, tenant_id)`,
              )
              .eq(CORRECTIONS_TENANT, tenantId)
              .in("student_id", batchIds)
              .eq("tenant_id", tenantId)
              .eq("attendance_records.tenant_id", tenantId)
              .eq("attendance_records.class_id", section.class_id)
              .gte("attendance_records.date", startDate)
              .lte("attendance_records.date", endDate)
              .lte("created_at", createdAtCutoff);
            if (afterId !== null) query = query.gt("id", afterId);
            return query.order("id", { ascending: true }).limit(pageSize);
          },
          100,
          { pageSize: 500, context: "Class attendance report" },
        )
        : [];

      const records = (attendanceEntries as Array<
        MarkRow & { student_id: string }
      >).map((entry) => withEffectiveMark(entry));

      // 4. Calculate statistics
      const totalStudents = (enrollments || []).length;
      const totalRecords = records.length;
      const presentCount = records.filter((a: any) =>
        a.status === "present"
      ).length;
      const absentCount = records.filter((a: any) =>
        a.status === "absent"
      ).length;
      const lateCount = records.filter((a: any) => a.status === "late").length;
      const attendanceRate = totalRecords > 0
        ? (presentCount / totalRecords) * 100
        : 0;

      // 5. Per-student statistics
      const studentStats = studentIds.map((id: string) => {
        const studentRecords = records.filter((a: any) => a.student_id === id);
        const enrollment = (enrollments || []).find((e: any) =>
          e.student_id === id
        );
        // PostgREST types a to-one embed as an array; at runtime it is an object.
        const profileId =
          (enrollment?.students as { profile_id?: string } | null)
            ?.profile_id;
        const studentName = profileMap[profileId || ""] || "N/A";

        return {
          studentId: id,
          studentName,
          totalDays: studentRecords.length,
          present: studentRecords.filter((r: any) =>
            r.status === "present"
          ).length,
          absent:
            studentRecords.filter((r: any) => r.status === "absent").length,
          late: studentRecords.filter((r: any) => r.status === "late").length,
          rate: studentRecords.length > 0
            ? ((studentRecords.filter((r: any) => r.status === "present")
              .length / studentRecords.length) * 100).toFixed(1)
            : "0.0",
        };
      });

      const result = {
        totalStudents,
        totalRecords,
        presentCount,
        absentCount,
        lateCount,
        attendanceRate: attendanceRate.toFixed(1),
        studentStats,
        profileMap,
      };

      return new Response(
        JSON.stringify({ success: true, data: result }),
        {
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
          status: 200,
        },
      );
    } catch (error) {
      // INV-TRUTH-006: a bounded refusal, never a partial answer or an outage.
      if (error instanceof MaterializationLimitExceededError) {
        return new Response(
          JSON.stringify({ success: false, error: error.publicMessage }),
          {
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
            status: 413,
          },
        );
      }
      return new Response(
        JSON.stringify({ success: false, error: "Internal server error" }),
        {
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
          status: 500,
        },
      );
    }
  };
}

export const handleAttendanceReport = createAttendanceReportHandler();

if (import.meta.main) {
  serve(handleAttendanceReport);
}
