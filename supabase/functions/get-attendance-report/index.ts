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
    const startDate = body.start_date
    const endDate = body.end_date
    const schoolId = body.school_id

    if (!classSectionId || !startDate || !endDate) {
      return new Response(
        JSON.stringify({ success: false, error: 'class_section_id, start_date, and end_date are required' }),
        { headers: { ...corsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    // 1. Get students in the class
    const { data: enrollments, error: enrollError } = await supabase
      .from('student_enrollments')
      .select('student_id, students(id, profile_id)')
      .eq('class_section_id', classSectionId)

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

    // 3. Get attendance records
    const { data: attendanceRecords, error: attError } = studentIds.length > 0
      ? await supabase
          .from('attendance_records')
          .select('student_id, status, created_at')
          .in('student_id', studentIds)
          .gte('created_at', startDate)
          .lte('created_at', endDate)
      : { data: [], error: null }

    if (attError) throw attError

    const records = attendanceRecords || []

    // 4. Calculate statistics
    const totalStudents = (enrollments || []).length
    const totalRecords = records.length
    const presentCount = records.filter((a: any) => a.status === 'present').length
    const absentCount = records.filter((a: any) => a.status === 'absent').length
    const lateCount = records.filter((a: any) => a.status === 'late').length
    const attendanceRate = totalRecords > 0
      ? (presentCount / totalRecords) * 100
      : 0

    // 5. Per-student statistics
    const studentStats = studentIds.map((id: string) => {
      const studentRecords = records.filter((a: any) => a.student_id === id)
      const enrollment = (enrollments || []).find((e: any) => e.student_id === id)
      const profileId = enrollment?.students?.profile_id
      const studentName = profileMap[profileId || ''] || 'N/A'

      return {
        studentId: id,
        studentName,
        totalDays: studentRecords.length,
        present: studentRecords.filter((r: any) => r.status === 'present').length,
        absent: studentRecords.filter((r: any) => r.status === 'absent').length,
        late: studentRecords.filter((r: any) => r.status === 'late').length,
        rate: studentRecords.length > 0
          ? ((studentRecords.filter((r: any) => r.status === 'present').length / studentRecords.length) * 100).toFixed(1)
          : '0.0',
      }
    })

    const result = {
      totalStudents,
      totalRecords,
      presentCount,
      absentCount,
      lateCount,
      attendanceRate: attendanceRate.toFixed(1),
      studentStats,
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
