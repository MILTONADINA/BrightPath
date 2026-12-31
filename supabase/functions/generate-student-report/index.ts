// Edge Function: Generate Student Report
import { serve } from "../_shared/release-contained-serve.ts";
import { createClient } from "npm:@supabase/supabase-js@2.108.1";

import { corsHeaders } from "../_shared/cors.ts";
import { reportGradeVisibility } from "../_shared/report-grade-visibility.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { hasReportCardStaffAccess } from "../generate-report-card/report-card-authz.ts";
import { isGuardianLinkedToStudent } from "../_shared/guardian-link.ts";
import { CORRECTIONS_EMBED } from "../_shared/attendance-effective-mark.ts";
import {
  type AttendanceQuery,
  fetchAllAttendanceEntries,
  studentAttendancePage,
  termAttendanceBounds,
} from "./attendance-entries.ts";
import {
  fetchAllStudentGrades,
  studentGradePage,
  type StudentGradeQuery,
} from "./grade-entries.ts";
import {
  buildRemarks,
  buildStudentName,
  calculateAcademicAverages,
} from "./report-helpers.ts";
import { loadCurrentStudentEnrollment } from "./current-enrollment.ts";

interface ReportRequest {
  studentId: string;
  termId?: string;
}

interface StudentReportGrade {
  id: string;
  subject_id?: string | null;
  marks_obtained?: string | number | null;
  max_marks?: string | number | null;
  percentage?: string | number | null;
  remarks?: string | null;
  entered_at?: string | null;
  verified_at?: unknown;
  subject?: { name?: string | null; code?: string | null } | null;
  assessment?: {
    name?: string | null;
    status?: string | null;
    type?: string | null;
    weight?: string | number | null;
  } | null;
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
    // NO `role` column), scoped to the caller's tenant. organization_id comes
    // along because user_roles rows are SCHOOL-scoped and a tenant holds many
    // schools — the staff gate below has to prove the caller's scope covers
    // this student's school.
    const { data: callerRoles, error: callerRolesError } = await supabase
      .from("user_roles")
      .select("role, organization_id")
      .eq("user_id", callerUserId)
      .eq("tenant_id", tenantId);
    if (callerRolesError) {
      return reportReadUnavailable(req);
    }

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
        profile:profiles(full_name, email)
      `,
      )
      .eq("id", studentId)
      .eq("tenant_id", tenantId)
      .is("deleted_at", null)
      .maybeSingle();

    if (studentError) {
      return reportReadUnavailable(req);
    }
    if (!student) {
      return new Response(JSON.stringify({ error: "Student not found" }), {
        status: 404,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Fail-closed authZ gate. STAFF pass only on the academic-records
    // capability, scoped to the student's school; otherwise the caller may pull
    // their OWN report (student.profile_id === callerUserId) or that of a child
    // they are verifiably linked to as a guardian.
    //
    // The staff half used to be `isReportPrivileged(callerRole)` ->
    // `getRoleLevel(role) <= MAX_INVITER_LEVEL` (35). A hierarchy level is a
    // RANKING, not a capability: bursar/finance (35, plus the
    // university_bursar / finance_officer / accountant aliases), professor
    // (35), games_master and discipline_master (32), industrial_liaison (33),
    // attachment_coordinator (34) and even vendor (1) skipped the ownership
    // branch entirely and pulled any student's grades, attendance and remarks
    // by id — across schools, because the check was organization-blind.
    if (
      !hasReportCardStaffAccess(
        callerRoles,
        (student as { organization_id?: string }).organization_id,
      )
    ) {
      let allowed =
        (student as { profile_id?: string }).profile_id === callerUserId;
      if (!allowed) {
        // INV-CONTRACT-006 (F1152): the legacy `parent_student_links` table is
        // no longer written by anything — POST /guardians/link writes
        // `student_guardians`, and ParentChildGuard reads guardians ->
        // student_guardians. Reading only the legacy table denied every parent
        // linked since that migration. The shared helper checks the canonical
        // chain first, the legacy table second, and reports a failed read
        // distinctly from "not linked" (INV-CONC-003).
        const link = await isGuardianLinkedToStudent(supabase, {
          userId: callerUserId,
          studentId,
          tenantId,
        });
        if (!link.ok) {
          return reportReadUnavailable(req);
        }
        allowed = link.linked;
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

    const currentEnrollment = await loadCurrentStudentEnrollment(
      supabase,
      tenantId,
      studentId,
    );
    if (currentEnrollment.error) {
      return reportReadUnavailable(req);
    }

    // Get grades for the student (tenant-scoped + honor soft-delete). The
    // `grades` table HAS a nullable `deleted_at` column (mirror the sibling
    // report-card / class-performance filter). It has no `exams` relation and
    // no `score` column — it links to `assessments` via assessment_id, carries
    // a direct `term_id` FK, and stores the mark in `marks_obtained`
    // (DECIMAL) / `percentage`. Query against the real schema.
    const gradeSelect = `
        id,
        subject_id,
        marks_obtained,
        max_marks,
        percentage,
        remarks,
        entered_at,
        verified_at,
        subject:subjects(name, code),
        assessment:assessments!inner(name, type, status, weight)
      `;
    let allGrades: StudentReportGrade[];
    try {
      allGrades = await fetchAllStudentGrades(
        studentGradePage(
          () =>
            supabase.from("grades").select(
              gradeSelect,
            ) as unknown as StudentGradeQuery<StudentReportGrade>,
          {
            studentId,
            tenantId,
            ...(termId ? { termId } : {}),
            liveAssessmentEmbed: "assessment",
          },
        ),
      );
    } catch (gradesError) {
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
    const gradeVisibility = reportGradeVisibility(allGrades);
    const grades = gradeVisibility.visibleRows;
    const visibleGrades = grades;
    // INV-CONTRACT-006: when the response is stamped with a term
    // (`period: { term_id: termId }` below), the attendance underneath it MUST
    // be that term's. The canonical loader
    // (backend/src/academic/report-cards/report-cards.helpers.ts
    // `attendanceWhere`) bounds `attendance_records.date` by the term's
    // start/end, so resolve the term here and fail closed on an unknown one: an
    // unresolvable period rendered an authoritative report over the student's
    // LIFETIME history under a term heading (8 present / 2 absent inside a
    // 20/20 lifetime was published as 40 days at 50%, not 10 days at 80%).
    let termBounds = termAttendanceBounds(null);
    if (termId) {
      const { data: term, error: termError } = await supabase
        .from("terms")
        .select("start_date, end_date")
        .eq("id", termId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (termError) {
        return reportReadUnavailable(req);
      }
      if (!term) {
        return new Response(JSON.stringify({ error: "Term not found" }), {
          status: 404,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }
      termBounds = termAttendanceBounds(term);
    }

    // Current attendance marking writes one class/day parent row to
    // attendance_records and one per-student status to attendance_entries. The
    // standalone legacy `attendance` table is not written by that workflow.
    // Read every canonical entry in bounded pages, joining its record both for
    // the date contract and to tenant-scope BOTH sides of this service-role
    // query. A resolved PostgREST error is not an empty attendance history.
    let attendance;
    try {
      attendance = await fetchAllAttendanceEntries(
        studentAttendancePage(
          () =>
            supabase
              .from("attendance_entries")
              .select(
                `
            id,
            status,
            organization_id,
            ${CORRECTIONS_EMBED},
            attendance_record:attendance_records!inner(date)
          `,
              ) as unknown as AttendanceQuery,
          { studentId, tenantId, bounds: termBounds },
        ),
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

    const academicAverages = calculateAcademicAverages(grades);

    // Teacher remarks come from the `grades.remarks` column (already fetched
    // above). There is no separate `student_remarks` table — the old query
    // silently PGRST205-failed and left remarks permanently empty.
    const remarks = buildRemarks(grades);

    const report = {
      student: {
        id: student.id,
        name: buildStudentName(student),
        admission_number: student.admission_number,
        current_class: currentEnrollment.data?.class_section?.name ||
          "Not Enrolled",
        grade_level: currentEnrollment.data?.class_section?.grade_levels?.name,
      },
      period: termId ? { term_id: termId } : { type: "cumulative" },
      academics: {
        publication_state: gradeVisibility.publicationState,
        totals_final: gradeVisibility.totalsFinal,
        raw_grade_count: gradeVisibility.rawCount,
        visible_grade_count: gradeVisibility.visibleCount,
        hidden_grade_count: gradeVisibility.hiddenCount,
        overall_average: gradeVisibility.totalsFinal
          ? Math.round(academicAverages.overallAverage * 100) / 100
          : null,
        subjects: gradeVisibility.totalsFinal
          ? academicAverages.subjects.map((s) => ({
            subject: s.subject,
            average: Math.round(s.average * 100) / 100,
            grade_count: s.gradeCount,
          }))
          : [],
        total_exams: visibleGrades.length,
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

function reportReadUnavailable(req: Request): Response {
  // A resolved PostgREST SELECT error is not proof that an authorization row
  // or report record is absent. Preserve the outage distinction so callers do
  // not receive a fabricated 403/404 or an incomplete academic report.
  return new Response(JSON.stringify({ error: "Unable to load report data" }), {
    status: 503,
    headers: {
      ...corsHeaders(req.headers.get("origin")),
      "Content-Type": "application/json",
    },
  });
}
