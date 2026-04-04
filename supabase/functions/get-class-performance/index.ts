import { serve } from 'https://deno.land/std@0.220.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const ALLOWED_ORIGINS = [
  'https://bright-path-ten.vercel.app',
  'https://marketing-plum-sigma.vercel.app',
  'http://localhost:8080',
  'http://localhost:3000',
];

const corsHeaders = (origin?: string | null) => {
  const allowed =
    origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o))
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-idempotency-key',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
  };
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(req.headers.get('origin')) })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    // Verify the user's JWT
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: 'Missing authorization header' }),
        { headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' }, status: 401 }
      )
    }

    const supabase = createClient(supabaseUrl, supabaseKey)

    // Verify user from JWT
    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' }, status: 401 }
      )
    }

    // Read params from POST body
    const body = await req.json().catch(() => ({}))
    const classSectionId = body.class_section_id
    const academicYearId = body.academic_year_id
    const schoolId = body.school_id

    if (!classSectionId || !academicYearId) {
      return new Response(
        JSON.stringify({ success: false, error: 'class_section_id and academic_year_id are required' }),
        { headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    // 1. Get students enrolled in this class for this academic year
    const { data: enrollments, error: enrollError } = await supabase
      .from('student_enrollments')
      .select('student_id, students(id, profile_id)')
      .eq('class_section_id', classSectionId)
      .eq('academic_year_id', academicYearId)

    if (enrollError) throw enrollError

    const studentIds = (enrollments || []).map((e: any) => e.student_id)
    const profileIds = (enrollments || [])
      .map((e: any) => e.students?.profile_id)
      .filter(Boolean) as string[]

    // 2. Get student profiles
    const { data: profiles } = profileIds.length > 0
      ? await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', profileIds)
      : { data: [] }

    const profileMap: Record<string, string> = {}
    for (const p of (profiles || [])) {
      profileMap[p.id] = p.full_name
    }

    // 3. Get grades for these students
    const { data: grades, error: gradesError } = studentIds.length > 0
      ? await supabase
          .from('grades')
          .select('score, student_id, assessment_id')
          .in('student_id', studentIds)
      : { data: [], error: null }

    if (gradesError) throw gradesError

    // 4. Get assessment details for the selected term
    const assessmentIds = [...new Set((grades || []).map((g: any) => g.assessment_id).filter(Boolean))]
    const { data: assessments } = assessmentIds.length > 0
      ? await supabase
          .from('assessments')
          .select('id, name, term_id')
          .in('id', assessmentIds)
          .eq('term_id', academicYearId)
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
