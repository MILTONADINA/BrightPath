// Edge Function: Generate Student Report
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { isReportPrivileged } from "../generate-pdf-report/report-projection.ts";
import { fetchAllAttendanceEntries } from "./attendance-entries.ts";
import {
  buildRemarks,
  buildStudentName,
  selectCallerRole,
} from "./report-helpers.ts";

interface ReportRequest {
  studentId: string;
  termId?: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // SECURITY (R6-27): the previous code only checked for the PRESENCE of an
    // Authorization header (any non-empty value passed) and used the service-role
    // key, which bypasses RLS — passing the JWT in global.headers does NOT subject
    // service-role queries to RLS. That let any caller fetch any student's profile,
    // grades and attendance by enumerating studentId. Validate the JWT, derive the
    // caller's tenant, and scope the authoritative student lookup to that tenant.
    const caller = await resolveCallerTenant(req);
    if ("error" in caller) {
      return new Response(JSON.stringify({ error: caller.error }), {
        status: caller.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    const tenantId = caller.tenantId;
    const callerUserId = caller.userId;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Resolve the caller's role for the authZ gate below. resolveCallerTenant
    // only verifies the tenant — this function runs under the service-role key
    // (RLS bypassed), so an in-code role/ownership gate is the only authZ
    // backstop preventing any tenant member from enumerating studentId and
    // reading another student's profile/grades/attendance.
    //
    // Roles live in the canonical `user_roles` table (the `profiles` table has
    // NO `role` column), scoped to the caller's tenant. Take the most
    // privileged role so isReportPrivileged() reflects their highest authority.
    const { data: callerRoles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", callerUserId)
      .eq("tenant_id", tenantId);
    const callerRole = selectCallerRole(callerRoles);

    const body: ReportRequest = await req.json().catch(
      () => ({} as ReportRequest),
    );
    const { studentId, termId } = body;

    if (!studentId) {
      return new Response(JSON.stringify({ error: "Missing studentId" }), {
        status: 400,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Get student information — tenant-scoped + honor soft-delete. A cross-tenant
    // studentId resolves to no row → 404 (never leak existence/identity).
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select(
        `
        *,
        profile:profiles(full_name, email),
        class_sections:student_enrollments(
          class_section:class_sections(name, grade_levels(name))
        )
      `,
      )
      .eq("id", studentId)
      .eq("tenant_id", tenantId)
      .is("deleted_at", null)
      .maybeSingle();

    if (studentError || !student) {
      return new Response(JSON.stringify({ error: "Student not found" }), {
        status: 404,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Fail-closed authZ gate. Privileged staff (admin/school_admin/principal/
    // finance tier) may pull any tenant-scoped student's report. Otherwise the
    // caller may only pull their OWN report (student.profile_id ===
    // callerUserId) or that of a child they are verifiably linked to via
    // parent_student_links. Everyone else (other students, unrelated parents,
    // weak support staff, unknown roles) is denied.
    if (!isReportPrivileged(callerRole)) {
      let allowed =
        (student as { profile_id?: string }).profile_id === callerUserId;
      if (!allowed) {
        const { data: link } = await supabase
          .from("parent_student_links")
          .select("id")
          .eq("parent_id", callerUserId)
          .eq("student_id", studentId)
          .eq("tenant_id", tenantId)
          .maybeSingle();
        allowed = !!link;
      }
      if (!allowed) {
        return new Response(
          JSON.stringify({
            error: "Insufficient privilege to view this report",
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
    }

    // Get grades for the student (tenant-scoped + honor soft-delete). The
    // `grades` table HAS a nullable `deleted_at` column (mirror the sibling
    // report-card / class-performance filter). It has no `exams` relation and
    // no `score` column — it links to `assessments` via assessment_id, carries
    // a direct `term_id` FK, and stores the mark in `marks_obtained`
    // (DECIMAL) / `percentage`. Query against the real schema.
    let gradesQuery = supabase
      .from("grades")
      .select(
        `
        *,
        subject:subjects(name, code),
        assessment:assessments(name, type)
      `,
      )
      .eq("student_id", studentId)
      .eq("tenant_id", tenantId)
      .is("deleted_at", null);

    if (termId) {
      gradesQuery = gradesQuery.eq("term_id", termId);
    }

    const { data: grades, error: gradesError } = await gradesQuery;
    if (gradesError) {
      console.error("Generate student report grades query error:", gradesError);
      return new Response(
        JSON.stringify({ error: "Failed to generate report" }),
        {
          status: 500,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Current attendance marking writes one class/day parent row to
    // attendance_records and one per-student status to attendance_entries. The
    // standalone legacy `attendance` table is not written by that workflow.
    // Read every canonical entry in bounded pages, joining its record both for
    // the date contract and to tenant-scope BOTH sides of this service-role
    // query. A resolved PostgREST error is not an empty attendance history.
    let attendance;
    try {
      attendance = await fetchAllAttendanceEntries((from, to) =>
        supabase
          .from("attendance_entries")
          .select(
            `
            id,
            status,
            attendance_record:attendance_records!inner(date)
          `,
          )
          .eq("student_id", studentId)
          .eq("tenant_id", tenantId)
          .eq("attendance_record.tenant_id", tenantId)
          .order("id", { ascending: true })
          .range(from, to)
      );
    } catch (attendanceError) {
      console.error(
        "Generate student report attendance query error:",
        attendanceError,
      );
      return new Response(
        JSON.stringify({ error: "Failed to generate report" }),
        {
          status: 500,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const attendanceSummary = {
      total: attendance?.length || 0,
      present: attendance?.filter((a) => a.status === "present").length || 0,
      absent: attendance?.filter((a) => a.status === "absent").length || 0,
      late: attendance?.filter((a) => a.status === "late").length || 0,
    };

    // Calculate subject averages
    const subjectAverages: Record<
      string,
      { subject: string; average: number; grades: number[] }
    > = {};

    // `marks_obtained` is a DECIMAL, which PostgREST returns as a string —
    // coerce to Number and skip non-numeric/null rows so the average math
    // never produces NaN.
    for (const grade of grades || []) {
      const mark = Number(grade.marks_obtained);
      if (!Number.isFinite(mark)) {
        continue;
      }
      const subjectName = grade.subject?.name || "Unknown";
      if (!subjectAverages[subjectName]) {
        subjectAverages[subjectName] = {
          subject: subjectName,
          average: 0,
          grades: [],
        };
      }
      subjectAverages[subjectName].grades.push(mark);
    }

    for (const key in subjectAverages) {
      const gradeArr = subjectAverages[key].grades;
      subjectAverages[key].average = gradeArr.reduce((a, b) => a + b, 0) /
        gradeArr.length;
    }

    // Calculate overall average from the same coerced marks.
    const allGrades = (grades || [])
      .map((g) => Number(g.marks_obtained))
      .filter((n) => Number.isFinite(n));
    const overallAverage = allGrades.length > 0
      ? allGrades.reduce((a, b) => a + b, 0) / allGrades.length
      : 0;

    // Teacher remarks come from the `grades.remarks` column (already fetched
    // above). There is no separate `student_remarks` table — the old query
    // silently PGRST205-failed and left remarks permanently empty.
    const remarks = buildRemarks(grades);

    const report = {
      student: {
        id: student.id,
        name: buildStudentName(student),
        admission_number: student.admission_number,
        current_class: student.class_sections?.[0]?.class_section?.name ||
          "Not Enrolled",
        grade_level: student.class_sections?.[0]?.class_section?.grade_levels
          ?.name,
      },
      period: termId ? { term_id: termId } : { type: "cumulative" },
      academics: {
        overall_average: Math.round(overallAverage * 100) / 100,
        subjects: Object.values(subjectAverages).map((s) => ({
          subject: s.subject,
          average: Math.round(s.average * 100) / 100,
          grade_count: s.grades.length,
        })),
        total_exams: grades?.length || 0,
      },
      attendance: {
        ...attendanceSummary,
        rate: attendanceSummary.total > 0
          ? Math.round(
            (attendanceSummary.present / attendanceSummary.total) * 100,
          )
          : 0,
      },
      remarks,
      generated_at: new Date().toISOString(),
    };

    return new Response(JSON.stringify({ report }), {
      status: 200,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("Generate student report error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to generate report",
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
});
