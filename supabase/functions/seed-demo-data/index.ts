import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    // Get user from JWT
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) throw new Error('Unauthorized');

    // Get user's tenant and school
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('tenant_id, school_id')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) throw new Error('Profile not found');

    const { tenant_id, school_id } = profile;
    const summary: any = {};

    console.log(`Seeding demo data for tenant: ${tenant_id}, school: ${school_id}`);

    // 1. Academic Years
    const { data: academicYear, error: ayError } = await supabase
      .from('academic_years')
      .upsert({
        school_id,
        tenant_id,
        name: '2024-2025',
        start_date: '2024-09-01',
        end_date: '2025-08-31',
        is_current: true,
      }, { onConflict: 'school_id,name' })
      .select()
      .single();

    if (ayError) throw ayError;
    summary.academic_years = 1;

    // 2. Terms
    const terms = [
      { term_number: 1, name: 'Term 1', start_date: '2024-09-01', end_date: '2024-12-15', is_current: true },
      { term_number: 2, name: 'Term 2', start_date: '2025-01-06', end_date: '2025-04-15', is_current: false },
      { term_number: 3, name: 'Term 3', start_date: '2025-04-28', end_date: '2025-08-31', is_current: false },
    ];

    const { data: termData } = await supabase
      .from('terms')
      .upsert(
        terms.map(t => ({ ...t, academic_year_id: academicYear.id })),
        { onConflict: 'academic_year_id,term_number' }
      )
      .select();

    summary.terms = termData?.length || 0;
    const currentTerm = termData?.find(t => t.is_current);

    // 3. Departments
    const departments = [
      { code: 'MATH', name: 'Mathematics' },
      { code: 'SCI', name: 'Science' },
      { code: 'ENG', name: 'English' },
      { code: 'HIST', name: 'History' },
    ];

    const { data: deptData } = await supabase
      .from('departments')
      .upsert(
        departments.map(d => ({ ...d, school_id, tenant_id })),
        { onConflict: 'school_id,code' }
      )
      .select();

    summary.departments = deptData?.length || 0;

    // 4. Programs
    const programs = [
      { name: 'Grade 9', level: 'secondary', duration_years: 1 },
      { name: 'Grade 10', level: 'secondary', duration_years: 1 },
    ];

    const { data: programData } = await supabase
      .from('programs')
      .upsert(
        programs.map(p => ({ ...p, school_id })),
        { onConflict: 'school_id,name' }
      )
      .select();

    summary.programs = programData?.length || 0;

    // 5. Class Sections
    const classSections = [
      { name: 'Grade 9A', program_id: programData![0].id, academic_year_id: academicYear.id, capacity: 40 },
      { name: 'Grade 9B', program_id: programData![0].id, academic_year_id: academicYear.id, capacity: 40 },
      { name: 'Grade 10A', program_id: programData![1].id, academic_year_id: academicYear.id, capacity: 35 },
    ];

    const { data: classData } = await supabase
      .from('class_sections')
      .upsert(classSections, { onConflict: 'program_id,academic_year_id,name' })
      .select();

    summary.class_sections = classData?.length || 0;

    // 6. Courses
    const courses = [
      { code: 'MATH101', name: 'Algebra I', program_id: programData![0].id, department_id: deptData![0].id, credits: 4 },
      { code: 'SCI101', name: 'Biology', program_id: programData![0].id, department_id: deptData![1].id, credits: 4 },
      { code: 'ENG101', name: 'English Literature', program_id: programData![0].id, department_id: deptData![2].id, credits: 3 },
    ];

    const { data: courseData } = await supabase
      .from('courses')
      .upsert(courses, { onConflict: 'program_id,code' })
      .select();

    summary.courses = courseData?.length || 0;

    // 7. Demo Students
    let studentCount = 0;
    for (let i = 1; i <= 20; i++) {
      const admNo = `STU2024${i.toString().padStart(3, '0')}`;
      
      const { data: existingStudent } = await supabase
        .from('students')
        .select('id')
        .eq('admission_number', admNo)
        .maybeSingle();

      if (existingStudent) continue;

      const { data: studentProfile } = await supabase
        .from('profiles')
        .insert({
          tenant_id,
          school_id,
          full_name: `Demo Student ${i}`,
          email: `student${i}@demo.school`,
          phone: `+254700000${i.toString().padStart(3, '0')}`,
          date_of_birth: `200${(i % 9) + 1}-0${(i % 12) + 1}-15`,
          gender: i % 2 === 0 ? 'male' : 'female',
        })
        .select()
        .single();

      if (!studentProfile) continue;

      await supabase
        .from('students')
        .insert({
          profile_id: studentProfile.id,
          admission_number: admNo,
          admission_date: '2024-09-01',
          status: 'active',
          guardian_name: `Guardian ${i}`,
          guardian_phone: `+254700000${i.toString().padStart(3, '0')}`,
          guardian_email: `guardian${i}@demo.school`,
          guardian_relationship: 'Parent',
        });

      // Enroll student
      const classIdx = i % classData!.length;
      await supabase
        .from('enrollments')
        .insert({
          student_id: studentProfile.id,
          class_section_id: classData![classIdx].id,
          academic_year_id: academicYear.id,
          enrollment_date: '2024-09-01',
          status: 'active',
        });

      studentCount++;
    }
    summary.students = studentCount;

    // 8. Demo Staff
    let staffCount = 0;
    for (let i = 1; i <= 5; i++) {
      const empNo = `STAFF2024${i.toString().padStart(3, '0')}`;
      
      const { data: existingStaff } = await supabase
        .from('staff')
        .select('id')
        .eq('employee_number', empNo)
        .maybeSingle();

      if (existingStaff) continue;

      const { data: staffProfile } = await supabase
        .from('profiles')
        .insert({
          tenant_id,
          school_id,
          full_name: `Teacher ${i}`,
          email: `teacher${i}@demo.school`,
          phone: `+254710000${i.toString().padStart(3, '0')}`,
          gender: i % 2 === 0 ? 'male' : 'female',
        })
        .select()
        .single();

      if (!staffProfile) continue;

      await supabase
        .from('staff')
        .insert({
          profile_id: staffProfile.id,
          employee_number: empNo,
          hire_date: '2024-01-01',
          department_id: deptData![i % deptData!.length].id,
          qualification: 'Bachelor of Education',
          specialization: departments[i % departments.length].name,
        });

      staffCount++;
    }
    summary.staff = staffCount;

    console.log('Demo data seeded successfully:', summary);

    return new Response(
      JSON.stringify({ success: true, summary }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error seeding demo data:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
