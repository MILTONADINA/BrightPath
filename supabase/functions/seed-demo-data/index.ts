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

    // 1. Academic Year - check if exists first
    let academicYear;
    const { data: existingAY } = await supabase
      .from('academic_years')
      .select('*')
      .eq('school_id', school_id)
      .eq('name', '2024-2025')
      .maybeSingle();

    if (existingAY) {
      academicYear = existingAY;
    } else {
      const { data: newAY, error: ayError } = await supabase
        .from('academic_years')
        .insert({
          school_id,
          tenant_id,
          name: '2024-2025',
          start_date: '2024-09-01',
          end_date: '2025-08-31',
          is_current: true,
        })
        .select()
        .single();
      
      if (ayError) throw new Error(`Academic year error: ${ayError.message}`);
      academicYear = newAY;
    }
    summary.academic_years = 1;

    // 2. Terms
    const termInserts = [];
    for (const term of [
      { term_number: 1, name: 'Term 1', start_date: '2024-09-01', end_date: '2024-12-15', is_current: true },
      { term_number: 2, name: 'Term 2', start_date: '2025-01-06', end_date: '2025-04-15', is_current: false },
      { term_number: 3, name: 'Term 3', start_date: '2025-04-28', end_date: '2025-08-31', is_current: false },
    ]) {
      const { data: existingTerm } = await supabase
        .from('terms')
        .select('id')
        .eq('academic_year_id', academicYear.id)
        .eq('term_number', term.term_number)
        .maybeSingle();
      
      if (!existingTerm) {
        termInserts.push({ ...term, academic_year_id: academicYear.id });
      }
    }

    let terms = [];
    if (termInserts.length > 0) {
      const { data: newTerms } = await supabase.from('terms').insert(termInserts).select();
      terms = newTerms || [];
    }
    
    const { data: allTerms } = await supabase
      .from('terms')
      .select('*')
      .eq('academic_year_id', academicYear.id);
    
    summary.terms = allTerms?.length || 0;
    const currentTerm = allTerms?.find(t => t.is_current);

    // 3. Departments
    const deptCodes = ['MATH', 'SCI', 'ENG', 'HIST'];
    const deptNames = ['Mathematics', 'Science', 'English', 'History'];
    const departments = [];
    
    for (let i = 0; i < deptCodes.length; i++) {
      const { data: existing } = await supabase
        .from('departments')
        .select('*')
        .eq('school_id', school_id)
        .eq('code', deptCodes[i])
        .maybeSingle();
      
      if (existing) {
        departments.push(existing);
      } else {
        const { data: newDept } = await supabase
          .from('departments')
          .insert({ code: deptCodes[i], name: deptNames[i], school_id, tenant_id })
          .select()
          .single();
        if (newDept) departments.push(newDept);
      }
    }
    summary.departments = departments.length;

    // 4. Programs
    const programs = [];
    for (const prog of [
      { name: 'Grade 9', level: 'secondary', duration_years: 1 },
      { name: 'Grade 10', level: 'secondary', duration_years: 1 },
    ]) {
      const { data: existing } = await supabase
        .from('programs')
        .select('*')
        .eq('school_id', school_id)
        .eq('name', prog.name)
        .maybeSingle();
      
      if (existing) {
        programs.push(existing);
      } else {
        const { data: newProg } = await supabase
          .from('programs')
          .insert({ ...prog, school_id })
          .select()
          .single();
        if (newProg) programs.push(newProg);
      }
    }
    summary.programs = programs.length;

    // 5. Class Sections
    const classSections = [];
    const classData = [
      { name: 'Grade 9A', program_idx: 0, capacity: 40 },
      { name: 'Grade 9B', program_idx: 0, capacity: 40 },
      { name: 'Grade 10A', program_idx: 1, capacity: 35 },
    ];

    for (const cls of classData) {
      const prog = programs[cls.program_idx];
      if (!prog) {
        console.warn('Missing program for class', cls);
        continue;
      }
      const { data: existing } = await supabase
        .from('class_sections')
        .select('*')
        .eq('program_id', prog.id)
        .eq('academic_year_id', academicYear.id)
        .eq('name', cls.name)
        .maybeSingle();
      
      if (existing) {
        classSections.push(existing);
      } else {
        const { data: newClass } = await supabase
          .from('class_sections')
          .insert({
            name: cls.name,
            program_id: prog.id,
            academic_year_id: academicYear.id,
            capacity: cls.capacity
          })
          .select()
          .single();
        if (newClass) classSections.push(newClass);
      }
    }
    summary.class_sections = classSections.length;

    // 6. Courses
    const courses = [];
    const courseData = [
      { code: 'MATH101', name: 'Algebra I', program_idx: 0, dept_idx: 0, credits: 4 },
      { code: 'SCI101', name: 'Biology', program_idx: 0, dept_idx: 1, credits: 4 },
      { code: 'ENG101', name: 'English Literature', program_idx: 0, dept_idx: 2, credits: 3 },
    ];

    for (const course of courseData) {
      const prog = programs[course.program_idx];
      const dept = departments[course.dept_idx];
      if (!prog || !dept) {
        console.warn('Missing program or department for course', course);
        continue;
      }
      const { data: existing } = await supabase
        .from('courses')
        .select('*')
        .eq('program_id', prog.id)
        .eq('code', course.code)
        .maybeSingle();
      
      if (existing) {
        courses.push(existing);
      } else {
        const { data: newCourse } = await supabase
          .from('courses')
          .insert({
            code: course.code,
            name: course.name,
            program_id: prog.id,
            department_id: dept.id,
            credits: course.credits
          })
          .select()
          .single();
        if (newCourse) courses.push(newCourse);
      }
    }
    summary.courses = courses.length;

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
      if (classSections.length > 0) {
        const classIdx = i % classSections.length;
        await supabase
          .from('enrollments')
          .insert({
            student_id: studentProfile.id,
            class_section_id: classSections[classIdx].id,
            academic_year_id: academicYear.id,
            enrollment_date: '2024-09-01',
            status: 'active',
          });
      }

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

      const dept = departments.length > 0 ? departments[i % departments.length] : null;
      await supabase
        .from('staff')
        .insert({
          profile_id: staffProfile.id,
          employee_number: empNo,
          hire_date: '2024-01-01',
          department_id: dept ? dept.id : null,
          qualification: 'Bachelor of Education',
          specialization: dept ? deptNames[i % deptNames.length] : 'General',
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
