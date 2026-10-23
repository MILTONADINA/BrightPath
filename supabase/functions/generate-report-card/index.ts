// Deno Edge Function for generating PDF report cards
import { serve } from "../_shared/release-contained-serve.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { reportGradeVisibility } from "../_shared/report-grade-visibility.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { fetchAllStableKeysetRows } from "../_shared/paginated-read.ts";
import {
  letterForPercentage,
  parseGradeRanges,
} from "../_shared/report-grade-scale.ts";
import { formatGeneratedOn } from "./generated-on.ts";
import { requireGrades, summarizeGrades } from "./report-data.ts";
import { isGuardianLinkedToStudent } from "../_shared/guardian-link.ts";
import {
  hasReportCardOwnershipRole,
  hasReportCardRouteStaffAccess,
  organizationScope,
} from "./report-card-authz.ts";

/** Escape a value for safe interpolation into the returned HTML document. */
function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface GradeBreakdown {
  subject: string;
  score: number;
  grade: string;
  teacher: string;
  remarks?: string;
}

interface ReportCardData {
  student: {
    name: string;
    admission_number: string;
    class_name: string;
    term: string;
  };
  school: {
    name: string;
    logo_url?: string;
    address?: string;
    phone?: string;
    email?: string;
    motto?: string;
  };
  grades: GradeBreakdown[];
  summary: {
    total_score: number | null;
    average: number | null;
    position?: number;
    total_students?: number;
    attendance_percentage?: number;
  };
  publication: {
    state: "empty" | "pending" | "partial" | "published";
    raw_count: number;
    visible_count: number;
    hidden_count: number;
    totals_final: boolean;
  };
  comments: {
    class_teacher?: string;
    principal?: string;
  };
  term_info: {
    name: string;
    year: string;
    start_date: string;
    end_date: string;
  };
  /**
   * The day this document was produced, already resolved in the TENANT's IANA
   * timezone (INV-TIME-001). Carried as data rather than computed in the
   * renderer so the renderer has no way to reach for the host clock.
   */
  generated_on: string;
}

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // SECURITY (R6-27 sibling): the previous code only checked for the PRESENCE
    // of an Authorization header and used the service-role key (which bypasses
    // RLS — passing the JWT in global.headers does NOT subject service-role
    // queries to RLS). Any caller could fetch any student's report card (name +
    // grades) by enumerating studentId. Validate the JWT, derive the caller's
    // tenant, and scope the student lookup to that tenant.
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

    // Create Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Resolve the caller's role(s) for the authZ gate below. resolveCallerTenant
    // only verifies the tenant — this function runs under the service-role key
    // (RLS bypassed), so an in-code role/ownership gate is the only authZ
    // backstop preventing any tenant member from enumerating studentId and
    // reading another student's name + grades.
    //
    // Roles come from the canonical `user_roles` table scoped to user + tenant
    // (the `profiles` table has NO `role` column — selecting it errors 42703 and
    // would deny EVERY privileged caller). A query error is fail-closed: callers
    // fall through to the own/linked-parent ownership gate below.
    //
    // `organization_id` is selected ALONGSIDE the role because it is the caller's
    // school scope: a tenant holds many organizations, and staff provisioning
    // writes org-bound rows (misc-staff-profile-provisioning.helper.ts,
    // principal-hod-assignment.helper.ts). Selecting only the role string made
    // the gate organization-blind, letting a school-A principal read school-B
    // students' grades inside the same tenant. A NULL organization_id is
    // explicitly tenant-wide (owner / school_admin from organization-init.steps).
    const { data: callerRoles, error: callerRolesError } = await supabase
      .from("user_roles")
      .select("role, organization_id")
      .eq("user_id", callerUserId)
      .eq("tenant_id", tenantId);
    if (callerRolesError) {
      return reportCardReadUnavailable(req);
    }

    // Parse request body
    const { studentId, termId } = await req.json().catch(() => ({}));

    if (!studentId || !termId) {
      return new Response(
        JSON.stringify({ error: "Missing studentId or termId" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Fetch student data — tenant-scoped + honor soft-delete. A cross-tenant
    // studentId resolves to no row → 404 (never leak existence/identity).
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select(
        `
        id,
        first_name,
        last_name,
        admission_number,
        tenant_id,
        organization_id,
        profile_id
      `,
      )
      .eq("id", studentId)
      .eq("tenant_id", tenantId)
      .is("deleted_at", null)
      .maybeSingle();

    if (studentError) {
      return reportCardReadUnavailable(req);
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

    // Which school this student belongs to (`students.organization_id` is NOT
    // NULL in the baseline DDL). Unresolvable => "not proven", which the gate
    // below treats as a denial for organization-bound staff — never as "any".
    const studentOrganizationId = organizationScope(student.organization_id);

    // Fail-closed authZ gate. The staff half now mirrors the CANONICAL route
    // exactly — GET /report-cards/student/:studentId is
    // @Roles(TEACHER, ADMIN, SCHOOL_ADMIN, PRINCIPAL, PARENT, STUDENT) and
    // RolesGuard matches normalised roles with no hierarchy widening
    // (INV-CONTRACT-006). It previously used the broader academic-records set,
    // which admitted owner / org_admin / registrar / dean / hod / exam_officer
    // that the API refuses, while omitting `teacher`, which the API allows.
    // Otherwise the caller may only pull their OWN report card (student.profile_id
    // === callerUserId) or that of a child they are verifiably linked to as a
    // guardian. Everyone else (other students, unrelated parents, finance-only
    // staff, weak support staff, unknown roles) is denied.
    //
    // The staff branch is also ORGANIZATION-scoped: an academic role bound to
    // school A does not authorize a student of school B in the same tenant. Only
    // a role row with a NULL organization_id is tenant-wide.
    if (!hasReportCardRouteStaffAccess(callerRoles, studentOrganizationId)) {
      const hasStudentRole = hasReportCardOwnershipRole(callerRoles, "student");
      const hasParentRole = hasReportCardOwnershipRole(callerRoles, "parent");
      let allowed = hasStudentRole && student.profile_id === callerUserId;
      if (!allowed && hasParentRole) {
        // INV-CONTRACT-006 (F1152): this used to read only the LEGACY
        // `parent_student_links` table. Guardian linking writes
        // `student_guardians` (guardians-links.service.ts) and the canonical
        // ParentChildGuard reads guardians -> student_guardians, so a parent
        // linked through POST /guardians/link was invisible here and got 403 on
        // their own child's report card. The shared helper checks the canonical
        // chain first and the legacy table second, and distinguishes a failed
        // read from "not linked" (INV-CONC-003).
        const link = await isGuardianLinkedToStudent(supabase, {
          userId: callerUserId,
          studentId,
          tenantId,
        });
        if (!link.ok) {
          return reportCardReadUnavailable(req);
        }
        allowed = link.linked;
      }
      if (!allowed) {
        return new Response(
          JSON.stringify({
            error: "Insufficient privilege to view this report card",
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

    // Fetch organization (school) data — scoped to the STUDENT's school, still
    // re-checking tenant_id. The old `.eq("tenant_id", tenantId).single()` was
    // the same organization-blindness in read form: on a multi-school tenant
    // `.single()` resolves with a PGRST116 error (multiple rows), so the official
    // document silently degraded to the placeholder heading "School", and on a
    // tenant whose second school had not been created yet it would name whatever
    // single organization existed rather than the student's.
    let organization: { id: string; name: string } | null = null;
    if (studentOrganizationId) {
      const { data: organizationRow, error: organizationError } = await supabase
        .from("organizations")
        .select("id, name")
        .eq("id", studentOrganizationId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      // An outage must not render as a legitimate school name: a failed lookup
      // is reported, not papered over with the "School" fallback below.
      if (organizationError) {
        return new Response(
          JSON.stringify({ error: "Unable to load school details" }),
          {
            status: 503,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      organization = organizationRow as { id: string; name: string } | null;
    }

    // Fetch term data — tenant-scoped so a cross-tenant termId cannot be used.
    const { data: term, error: termError } = await supabase
      .from("terms")
      .select("*, academic_years(name)")
      .eq("id", termId)
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (termError) {
      return reportCardReadUnavailable(req);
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

    // INV-CONTRACT-006: the class printed on a report card is the class the
    // student sat in FOR THE REQUESTED TERM. The canonical loader
    // (backend/src/academic/report-cards/report-cards.service.ts) selects
    // `student_enrollments` with `{ deleted_at: null, term_id: termId }`,
    // newest first, take 1. This query filtered on `status = 'enrolled'` and no
    // term at all, so it resolved the student's CURRENT enrolment: after a
    // promotion, the Grade-7 Term-1 card printed "Class: Grade 8". Note the
    // status filter is gone deliberately — the canonical loader does not filter
    // status either, and a completed/withdrawn enrolment is still the class the
    // student sat in that term (soft-delete keeps academic history by design).
    // `student_enrollments.term_id` is a nullable UUID in schema.prisma and in
    // 0_baseline/migration.sql; applied-ddl.sql only adds `deleted_at`.
    const { data: enrollment, error: enrollmentError } = await supabase
      .from("student_enrollments")
      .select(
        `
        class_sections(name)
      `,
      )
      .eq("student_id", studentId)
      .eq("tenant_id", tenantId)
      .eq("term_id", termId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (enrollmentError) {
      return reportCardReadUnavailable(req);
    }

    // Fetch grades for this term - FIXED: use 'subjects' not 'courses', use assessment.term_id
    const grades = await fetchAllStableKeysetRows(
      (afterId, createdAtCutoff, pageSize) => {
        let query = supabase
          .from("grades")
          .select(
            `
        id,
        subject_id,
        marks_obtained,
        max_marks,
        percentage,
        remarks,
        verified_at,
        subjects(name),
        assessments!inner(term_id, status, weight)
      `,
          )
          .eq("student_id", studentId)
          .eq("tenant_id", tenantId)
          .is("deleted_at", null)
          .eq("assessments.term_id", termId)
          .is("assessments.deleted_at", null)
          .lte("created_at", createdAtCutoff);
        if (afterId !== null) query = query.gt("id", afterId);
        return query.order("id", { ascending: true }).limit(pageSize);
      },
      { pageSize: 500, context: "Student term report-card grades" },
    );

    const gradeVisibility = reportGradeVisibility(requireGrades(grades, null));
    const gradesList = gradeVisibility.visibleRows;
    const { totalScore, averagePercentage, subjects } = summarizeGrades(
      gradesList,
    );

    // INV-CONTRACT-006: the canonical card letters each COLLAPSED subject row
    // with the tenant's own scale (report-card-grading.helper.ts ->
    // grades-scale.helper.ts `loadGradeRanges`), because a stored
    // `grades.letter_grade` describes ONE assessment and cannot describe the
    // weighted subject mean printed beside it. Read the same rows here: the
    // tenant's active default grading system, else any active one. A read
    // OUTAGE must not degrade to the fallback ladder on an official document —
    // an absent row legitimately means "unconfigured", a PostgREST error does
    // not.
    const { data: gradingSystems, error: gradingSystemsError } = await supabase
      .from("grading_systems")
      .select("grade_ranges, is_default")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("is_default", { ascending: false, nullsFirst: false })
      .limit(1);
    if (gradingSystemsError) {
      return reportCardReadUnavailable(req);
    }
    const gradeRanges = parseGradeRanges(
      (gradingSystems ?? [])[0]?.grade_ranges,
    );

    // Type definitions for query results
    interface ClassSectionData {
      name?: string;
    }
    interface AcademicYearData {
      name?: string;
    }

    // INV-TIME-001: the day printed on an official academic record is a school
    // day, so it must come from the tenant's configured IANA timezone — never
    // from the Deno edge runtime's zone (UTC). A card produced at 01:00 EAT on
    // 22 Aug for a Nairobi school used to read "Generated on August 21, 2026",
    // a dated record carrying a day the school was never on. `tenants.timezone`
    // is NOT NULL with a default (baseline migration:6731), so an unresolvable
    // value is an outage: fail closed rather than substitute a plausible zone.
    const { data: tenantRow, error: tenantTimezoneError } = await supabase
      .from("tenants")
      .select("timezone")
      .eq("id", tenantId)
      .maybeSingle();
    if (tenantTimezoneError || !tenantRow?.timezone) {
      return reportCardReadUnavailable(req);
    }
    const generatedOn = formatGeneratedOn(new Date(), tenantRow.timezone);
    if (!generatedOn) {
      return reportCardReadUnavailable(req);
    }

    // Prepare report card data
    // All DB-sourced strings are HTML-escaped here so they are safe to
    // interpolate directly into the report card HTML below (XSS prevention).
    const reportData: ReportCardData = {
      student: {
        name: escapeHtml(`${student.first_name} ${student.last_name}`),
        admission_number: escapeHtml(student.admission_number || "N/A"),
        class_name: escapeHtml(
          (enrollment?.class_sections as ClassSectionData | null)?.name ||
            "N/A",
        ),
        term: escapeHtml(term.name),
      },
      school: {
        name: escapeHtml(organization?.name || "School"),
      },
      // One row PER SUBJECT carrying the weighted mean — the shape
      // buildCardData produces. Emitting one row per assessment both duplicated
      // subjects on the document and made a subject with more tests weigh more
      // in the overall average.
      grades: subjects.map((subject) => ({
        subject: escapeHtml(subject.subject),
        score: subject.score,
        grade: letterForPercentage(subject.exactScore, gradeRanges),
        teacher: "",
        remarks: escapeHtml(subject.remarks),
      })),
      summary: {
        total_score: gradeVisibility.totalsFinal ? totalScore : null,
        average: gradeVisibility.totalsFinal
          ? Math.round(averagePercentage * 10) / 10
          : null,
      },
      publication: {
        state: gradeVisibility.publicationState,
        raw_count: gradeVisibility.rawCount,
        visible_count: gradeVisibility.visibleCount,
        hidden_count: gradeVisibility.hiddenCount,
        totals_final: gradeVisibility.totalsFinal,
      },
      comments: {},
      term_info: {
        name: escapeHtml(term.name),
        year: escapeHtml(
          (term.academic_years as AcademicYearData)?.name ||
            new Date().getFullYear().toString(),
        ),
        start_date: term.start_date,
        end_date: term.end_date,
      },
      generated_on: escapeHtml(generatedOn),
    };

    // Generate HTML report card
    const html = generateReportCardHTML(reportData);

    return new Response(html, {
      status: 200,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "text/html",
      },
    });
  } catch (error) {
    // R76 #8 (sensitive-data exposure): log the raw error server-side only;
    // never return internal error detail (stack/driver messages) to the client.
    console.error("Error generating report card:", error);
    return new Response(
      JSON.stringify({ error: "Failed to generate report card" }),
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

function reportCardReadUnavailable(req: Request): Response {
  // supabase-js resolves SELECT failures. Rendering those null results as
  // "not found", "forbidden", or class "N/A" produces a false report card.
  return new Response(
    JSON.stringify({ error: "Unable to load report card data" }),
    {
      status: 503,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    },
  );
}

function generateReportCardHTML(data: ReportCardData): string {
  const gradeColor = (grade: string) => {
    if (["A+", "A", "A-"].includes(grade)) return "#22c55e";
    if (["B+", "B", "B-"].includes(grade)) return "#3b82f6";
    if (["C+", "C", "C-"].includes(grade)) return "#f59e0b";
    if (["D+", "D"].includes(grade)) return "#f97316";
    return "#ef4444";
  };

  const gradesHTML = data.grades
    .map(
      (g, i) => `
      <tr style="background-color: ${i % 2 === 0 ? "#f9fafb" : "#ffffff"}">
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb">${g.subject}</td>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center; font-weight: 600">${g.score}</td>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center">
          <span style="background-color: ${
        gradeColor(
          g.grade,
        )
      }; color: white; padding: 2px 8px; border-radius: 4px; font-weight: 600">${
        escapeHtml(
          g.grade,
        )
      }</span>
        </td>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb">${
        g.remarks || "-"
      }</td>
      </tr>
    `,
    )
    .join("");
  const pendingNotice = data.publication.hidden_count > 0
    ? `<div style="margin-bottom: 16px; padding: 12px; border-radius: 6px; background: #fef3c7; color: #92400e">${
      data.publication.state === "pending"
        ? "Results are pending publication. No final totals are available yet."
        : "Some results are pending publication. Final totals are withheld until release is complete."
    }</div>`
    : "";
  const emptyGradesMessage = data.publication.hidden_count > 0
    ? "Results pending publication"
    : "No grades recorded";
  const totalScoreText = data.summary.total_score === null
    ? "Pending"
    : String(data.summary.total_score);
  const averageText = data.summary.average === null
    ? "Pending"
    : `${data.summary.average}%`;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Report Card - ${data.student.name}</title>
  <style>
    @media print {
      body { margin: 0; }
      .no-print { display: none; }
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      max-width: 800px;
      margin: 0 auto;
      padding: 20px;
      color: #1f2937;
    }
    .print-btn {
      background: #3b82f6;
      color: white;
      border: none;
      padding: 10px 20px;
      border-radius: 6px;
      cursor: pointer;
      margin-bottom: 20px;
    }
    .print-btn:hover { background: #2563eb; }
  </style>
</head>
<body>
  <button class="print-btn no-print" onclick="window.print()">🖨️ Print Report Card</button>
  
  <div style="border: 2px solid #1e40af; padding: 30px; border-radius: 8px;">
    <!-- Header -->
    <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid #1e40af; padding-bottom: 20px">
      <h1 style="margin: 0; color: #1e40af; font-size: 24px">${data.school.name}</h1>
      <h2 style="margin: 15px 0 0; color: #374151; font-size: 18px">STUDENT REPORT CARD</h2>
      <p style="margin: 5px 0; color: #6b7280">${data.term_info.name} - ${data.term_info.year}</p>
    </div>
    
    <!-- Student Info -->
    <div style="display: flex; justify-content: space-between; margin-bottom: 25px; background: #f3f4f6; padding: 15px; border-radius: 8px">
      <div>
        <p style="margin: 5px 0"><strong>Student Name:</strong> ${data.student.name}</p>
        <p style="margin: 5px 0"><strong>Admission No:</strong> ${data.student.admission_number}</p>
      </div>
      <div style="text-align: right">
        <p style="margin: 5px 0"><strong>Class:</strong> ${data.student.class_name}</p>
        <p style="margin: 5px 0"><strong>Term:</strong> ${data.student.term}</p>
      </div>
    </div>
    
    <!-- Grades Table -->
    ${pendingNotice}
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px">
      <thead>
        <tr style="background-color: #1e40af; color: white">
          <th style="padding: 12px; text-align: left">Subject</th>
          <th style="padding: 12px; text-align: center; width: 80px">Score</th>
          <th style="padding: 12px; text-align: center; width: 80px">Grade</th>
          <th style="padding: 12px; text-align: left">Remarks</th>
        </tr>
      </thead>
      <tbody>
        ${
    gradesHTML ||
    `<tr><td colspan="4" style="padding: 20px; text-align: center; color: #6b7280">${emptyGradesMessage}</td></tr>`
  }
      </tbody>
    </table>
    
    <!-- Summary -->
    <div style="display: flex; gap: 20px; margin-bottom: 25px">
      <div style="flex: 1; background: linear-gradient(135deg, #3b82f6, #1d4ed8); color: white; padding: 20px; border-radius: 8px; text-align: center">
        <p style="margin: 0; font-size: 14px; opacity: 0.9">Total Score</p>
        <p style="margin: 5px 0; font-size: 28px; font-weight: 700">${totalScoreText}</p>
      </div>
      <div style="flex: 1; background: linear-gradient(135deg, #22c55e, #16a34a); color: white; padding: 20px; border-radius: 8px; text-align: center">
        <p style="margin: 0; font-size: 14px; opacity: 0.9">Average</p>
        <p style="margin: 5px 0; font-size: 28px; font-weight: 700">${averageText}</p>
      </div>
    </div>
    
    <!-- Comments Section -->
    <div style="border-top: 1px solid #e5e7eb; padding-top: 20px; margin-bottom: 20px">
      <h3 style="margin: 0 0 15px; color: #374151">Teacher's Comments</h3>
      <div style="background: #f9fafb; padding: 15px; border-radius: 8px; min-height: 60px; border: 1px dashed #d1d5db">
        <p style="margin: 0; color: #6b7280">${
    data.comments.class_teacher || "No comments provided."
  }</p>
      </div>
    </div>
    
    <!-- Signatures -->
    <div style="display: flex; justify-content: space-between; margin-top: 40px">
      <div style="text-align: center">
        <div style="border-top: 1px solid #1f2937; width: 200px; margin-bottom: 8px"></div>
        <p style="margin: 0; font-size: 14px; color: #6b7280">Class Teacher's Signature</p>
      </div>
      <div style="text-align: center">
        <div style="border-top: 1px solid #1f2937; width: 200px; margin-bottom: 8px"></div>
        <p style="margin: 0; font-size: 14px; color: #6b7280">Principal's Signature</p>
      </div>
    </div>
    
    <!-- Footer -->
    <div style="text-align: center; margin-top: 30px; padding-top: 15px; border-top: 1px solid #e5e7eb">
      <p style="margin: 0; font-size: 12px; color: #9ca3af">
        Generated on ${data.generated_on}
      </p>
    </div>
  </div>
</body>
</html>
  `;
}
