import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { fetchAllPaginatedRows } from "../_shared/paginated-read.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { hasReportCardStaffAccess } from "../generate-report-card/report-card-authz.ts";
import { computeClassStats, toScore } from "./class-performance-helpers.ts";

interface ClassPerformanceDependencies {
  createClient: typeof createClient;
  resolveCallerTenant: typeof resolveCallerTenant;
}

export function createClassPerformanceHandler(
  overrides: Partial<ClassPerformanceDependencies> = {},
) {
  const dependencies: ClassPerformanceDependencies = {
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
      // SECURITY (R6-13): service-role bypasses RLS, so tenant isolation must be
      // enforced here. Derive the tenant from the caller's JWT — never trust the
      // body class_section_id / school_id for authorization. Otherwise a tenant-A
      // user can read tenant-B student names + individual grade scores.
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
      // and read the full roster + individual grade scores of any class.
      //
      // The gate used to be `anyRolePrivileged` -> `getRoleLevel(role) <=
      // MAX_INVITER_LEVEL` (35). A hierarchy level is a RANKING, not a
      // capability: bursar/finance (35, plus the university_bursar /
      // finance_officer / accountant aliases), exam_officer (35), professor
      // (35), games_master and discipline_master (32), industrial_liaison (33),
      // attachment_coordinator (34), platform_admin (5) and even vendor (1) all
      // out-rank it and read every roster and per-student mark in the tenant.
      // It was also organization-blind: user_roles rows are school-scoped, and
      // a tenant holds many schools.
      //
      // Now the same academic-records capability + organization scope the
      // report-card route uses (generate-report-card/report-card-authz.ts).
      //
      // Roles live in the canonical `user_roles` table (the `profiles` table has
      // NO `role` column — selecting it 42703'd and 403'd EVERY legitimate caller).
      // Scope to the caller's tenant; a caller passes if ANY held role is
      // report-privileged.
      // Read params from POST body
      const body = await req.json().catch(() => ({}));
      const classSectionId = body.class_section_id;
      const academicYearId = body.academic_year_id;

      if (!classSectionId || !academicYearId) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "class_section_id and academic_year_id are required",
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

      const { data: callerRoles, error: rolesError } = await supabase
        .from("user_roles")
        .select("role, organization_id")
        .eq("user_id", caller.userId)
        .eq("tenant_id", tenantId);

      if (rolesError) throw rolesError;

      // 0. The requested section MUST belong to the caller's tenant, and we
      //    need its SCHOOL to scope the role rows. 404 (not 403) so we never
      //    leak the existence of another tenant's section.
      const { data: section, error: sectionError } = await supabase
        .from("class_sections")
        .select("id, class_id, classes(organization_id)")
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

      const sectionOrganizationId =
        (section as { classes?: { organization_id?: string } | null })?.classes
          ?.organization_id ?? null;

      if (!hasReportCardStaffAccess(callerRoles, sectionOrganizationId)) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Insufficient privilege to read class performance reports",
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



      // 1. Get students enrolled in this class for this academic year (tenant-scoped, honor soft-delete)
      const { data: enrollments, error: enrollError } = await supabase
        .from("student_enrollments")
        .select("student_id, students(id, profile_id)")
        .eq("class_section_id", classSectionId)
        .eq("academic_year_id", academicYearId)
        .eq("tenant_id", tenantId)
        .is("deleted_at", null);

      if (enrollError) throw enrollError;

      const studentIds = (enrollments || []).map((e: any) => e.student_id);
      const profileIds = (enrollments || [])
        .map((e: any) => e.students?.profile_id)
        .filter(Boolean) as string[];

      // 2. Get student profiles (tenant-scoped)
      const { data: profiles, error: profilesError } = profileIds.length > 0
        ? await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", profileIds)
          .eq("tenant_id", tenantId)
        : { data: [], error: null };

      if (profilesError) throw profilesError;

      const profileMap: Record<string, string> = {};
      for (const p of (profiles || [])) {
        profileMap[p.id] = p.full_name;
      }

      // Resolve the terms that belong to the requested academic year. A student
      // can have grades from prior years, so student_id + tenant_id alone is not
      // enough to scope the report to the requested class/year.
      const { data: targetYearTerms, error: termsError } = await supabase
        .from("terms")
        .select("id")
        .eq("academic_year_id", academicYearId)
        .eq("tenant_id", tenantId);

      if (termsError) throw termsError;

      const targetYearTermIds = (targetYearTerms || []).map((term: any) =>
        term.id
      );

      // 3. Get grades for these students in this class and academic year
      //    (tenant-scoped, honor soft-delete). The
      //    `grades` table has NO `score` column (the mark is `marks_obtained`
      //    DECIMAL) — selecting it 42703'd → 500, so pull `percentage` (the 0-100
      //    figure the stats use) and the link columns instead. The table DOES have
      //    a nullable `deleted_at` column (mirrors backend Prisma
      //    `gradesWhereInput.deleted_at: null`); filter it so soft-deleted grades
      //    are excluded from the stats and the returned/exported grade rows.
      const grades = studentIds.length > 0 && targetYearTermIds.length > 0
        ? await fetchAllPaginatedRows((from, to) =>
          supabase
            .from('grades')
            .select("percentage, marks_obtained, student_id, assessment_id")
            .in("student_id", studentIds)
            .eq("class_section_id", classSectionId)
            .in("term_id", targetYearTermIds)
            .eq("tenant_id", tenantId)
            .is("deleted_at", null)
            .order('id', { ascending: true })
            .range(from, to)
        )
        : [];

      // 4. Get assessment details for the graded assessments (tenant-scoped).
      //    Scope is by `in(assessmentIds)` — assessmentIds derive from the
      //    tenant-scoped, soft-delete-honoring grades of students enrolled in this
      //    section for the selected academic year. Do NOT filter on term_id here:
      //    `term_id` references the terms table, a different identifier space from
      //    academic_year_id, so equating them silently emptied the enrichment.
      const assessmentIds = [
        ...new Set(
          (grades || []).map((g: any) => g.assessment_id).filter(Boolean),
        ),
      ];
      const { data: assessments, error: assessmentsError } =
        assessmentIds.length > 0
          ? await supabase
            .from("assessments")
            .select("id, name, term_id")
            .in("id", assessmentIds)
            .eq("tenant_id", tenantId)
          : { data: [], error: null };

      if (assessmentsError) throw assessmentsError;

      const assessmentMap: Record<string, any> = {};
      for (const a of (assessments || [])) {
        assessmentMap[a.id] = a;
      }

      // 5. Enrich grades with assessment info. Expose `score` (0-100, derived from
      //    the real `percentage` column) so downstream consumers keep a stable key.
      const enrichedGrades = (grades || []).map((g: any) => ({
        ...g,
        score: toScore(g),
        assessments: assessmentMap[g.assessment_id] || null,
      }));

      // 6. Calculate statistics from the real `percentage` figure.
      const totalStudents = (enrollments || []).length;
      const stats = computeClassStats(grades || [], totalStudents);

      const result = {
        ...stats,
        grades: enrichedGrades,
        students: enrollments || [],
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

export const handleClassPerformance = createClassPerformanceHandler();

if (import.meta.main) {
  serve(handleClassPerformance);
}
