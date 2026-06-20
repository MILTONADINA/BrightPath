import { serve } from 'https://deno.land/std@0.220.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

import { corsHeaders } from "../_shared/cors.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { isReportPrivileged } from "../generate-pdf-report/report-projection.ts";

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(req.headers.get('origin')) })
  }

  try {
    // SECURITY (R6-13): service-role bypasses RLS, so tenant isolation must be
    // enforced here. Derive the tenant from the caller's JWT — never trust the
    // body class_section_id / school_id for authorization. Otherwise a tenant-A
    // user can read tenant-B student names + individual grade scores.
    const caller = await resolveCallerTenant(req)
    if ("error" in caller) {
      return new Response(
        JSON.stringify({ success: false, error: caller.error }),
        { headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' }, status: caller.status }
      )
    }
    const tenantId = caller.tenantId

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // SECURITY (R-edge HIGH read-IDOR): tenant-membership alone is NOT enough —
    // any tenant member (student/parent/nurse) could enumerate a class_section_id
    // and read the full roster + individual grade scores of any class. Fail-closed:
    // fetch the caller's role via the service client and deny unless management-
    // tier-or-above (isReportPrivileged: admin/school_admin/principal/finance tier).
    // Unknown roles -> denied. Mirrors the generate-pdf-report gate.
    // FOLLOWUP: scope teachers to only the sections they teach rather than the
    // whole tenant once privileged.
    const { data: callerProfile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', caller.userId)
      .maybeSingle()

    if (!isReportPrivileged(callerProfile?.role)) {
      return new Response(
        JSON.stringify({ success: false, error: 'Insufficient privilege to read class performance reports' }),
        { headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' }, status: 403 }
      )
    }

    // Read params from POST body
    const body = await req.json().catch(() => ({}))
    const classSectionId = body.class_section_id
    const academicYearId = body.academic_year_id

    if (!classSectionId || !academicYearId) {
      return new Response(
        JSON.stringify({ success: false, error: 'class_section_id and academic_year_id are required' }),
        { headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    // 0. Authorize: the requested class section MUST belong to the caller's tenant.
    //    404 (not 403) so we never leak the existence of another tenant's section.
    const { data: section } = await supabase
      .from('class_sections')
      .select('id')
      .eq('id', classSectionId)
      .eq('tenant_id', tenantId)
      .maybeSingle()

    if (!section) {
      return new Response(
        JSON.stringify({ success: false, error: 'Class section not found' }),
        { headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' }, status: 404 }
      )
    }

    // 1. Get students enrolled in this class for this academic year (tenant-scoped, honor soft-delete)
    const { data: enrollments, error: enrollError } = await supabase
      .from('student_enrollments')
      .select('student_id, students(id, profile_id)')
      .eq('class_section_id', classSectionId)
      .eq('academic_year_id', academicYearId)
      .eq('tenant_id', tenantId)
      .is('deleted_at', null)

    if (enrollError) throw enrollError

    const studentIds = (enrollments || []).map((e: any) => e.student_id)
    const profileIds = (enrollments || [])
      .map((e: any) => e.students?.profile_id)
      .filter(Boolean) as string[]

    // 2. Get student profiles (tenant-scoped)
    const { data: profiles } = profileIds.length > 0
      ? await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', profileIds)
          .eq('tenant_id', tenantId)
      : { data: [] }

    const profileMap: Record<string, string> = {}
    for (const p of (profiles || [])) {
      profileMap[p.id] = p.full_name
    }

    // 3. Get grades for these students (tenant-scoped, honor soft-delete)
    const { data: grades, error: gradesError } = studentIds.length > 0
      ? await supabase
          .from('grades')
          .select('score, student_id, assessment_id')
          .in('student_id', studentIds)
          .eq('tenant_id', tenantId)
          .is('deleted_at', null)
      : { data: [], error: null }

    if (gradesError) throw gradesError

    // 4. Get assessment details for the graded assessments (tenant-scoped).
    //    Scope is by `in(assessmentIds)` — assessmentIds derive from the
    //    tenant-scoped, soft-delete-honoring grades of students enrolled in this
    //    section for the selected academic year. Do NOT filter on term_id here:
    //    `term_id` references the terms table, a different identifier space from
    //    academic_year_id, so equating them silently emptied the enrichment.
    const assessmentIds = [...new Set((grades || []).map((g: any) => g.assessment_id).filter(Boolean))]
    const { data: assessments } = assessmentIds.length > 0
      ? await supabase
          .from('assessments')
          .select('id, name, term_id')
          .in('id', assessmentIds)
          .eq('tenant_id', tenantId)
      : { data: [] }

    const assessmentMap: Record<string, any> = {}
    for (const a of (assessments || [])) {
      assessmentMap[a.id] = a
    }

    // 5. Enrich grades with assessment info
    const enrichedGrades = (grades || []).map((g: any) => ({
      ...g,
      assessments: assessmentMap[g.assessment_id] || null,
    }))

    // 6. Calculate statistics
    const totalStudents = (enrollments || []).length
    const scores = enrichedGrades
      .map((g: any) => g.score)
      .filter((s: any) => s != null) as number[]
    const avgScore = scores.length > 0
      ? scores.reduce((sum: number, s: number) => sum + s, 0) / scores.length
      : 0
    const passRate = scores.length > 0
      ? (scores.filter((s: number) => s >= 50).length / scores.length) * 100
      : 0

    const result = {
      totalStudents,
      avgScore: avgScore.toFixed(1),
      passRate: passRate.toFixed(1),
      highestScore: scores.length > 0 ? Math.max(...scores) : 0,
      lowestScore: scores.length > 0 ? Math.min(...scores) : 100,
      grades: enrichedGrades,
      students: enrollments || [],
      profileMap,
    }

    return new Response(
      JSON.stringify({ success: true, data: result }),
      { headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' }, status: 200 }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: "Internal server error" }),
      { headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})
