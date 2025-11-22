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

    // Demo data summary interface
    interface DemoDataSummary {
      academic_years?: number;
      terms?: number;
      departments?: number;
      programs?: number;
      class_sections?: number;
      courses?: number;
      students?: number;
      staff?: number;
      timetable_slots?: number;
      assessments?: number;
      grades?: number;
      attendance_sessions?: number;
      attendance_records?: number;
      fee_profiles?: number;
      invoices?: number;
      payments?: number;
      enrollments?: number;
    }

    const summary: DemoDataSummary = {};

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

      if (ayError) {
        const errorMessage = ayError instanceof Error ? ayError.message : "Unknown error";
        throw new Error(`Academic year error: ${errorMessage}`);
      }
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
    const deptData = [
      { code: 'MATH', name: 'Mathematics' },
      { code: 'SCI', name: 'Science' },
      { code: 'ENG', name: 'English' },
      { code: 'HIST', name: 'History' },
      { code: 'PE', name: 'Physical Education' },
      { code: 'ART', name: 'Arts & Music' },
    ];
    const departments = [];

    for (const dept of deptData) {
      const { data: existing } = await supabase
        .from('departments')
        .select('*')
        .eq('school_id', school_id)
        .eq('code', dept.code)
        .maybeSingle();

      if (existing) {
        departments.push(existing);
      } else {
        const { data: newDept, error: deptError } = await supabase
          .from('departments')
          .insert({
            code: dept.code,
            name: dept.name,
            school_id,
            description: `${dept.name} Department`
          })
          .select()
          .single();
        if (deptError) {
          console.error(`Error creating department ${dept.code}:`, deptError);
        } else if (newDept) {
          departments.push(newDept);
        }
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

    // 7. Demo Students (50 students) - Create real auth users
    let studentCount = 0;
    for (let i = 1; i <= 50; i++) {
      const admNo = `STU2024${i.toString().padStart(3, '0')}`;

      const { data: existingStudent } = await supabase
        .from('students')
        .select('id')
        .eq('admission_number', admNo)
        .maybeSingle();

      if (existingStudent) continue;

      const profileEmail = `student${i}@demo.school`;
      const password = `Demo@${i}2024`;

      // Find or create auth user + profile
      let studentProfileId: string | null = null;

      // Check if profile exists
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', profileEmail)
        .maybeSingle();

      if (existingProfile) {
        studentProfileId = existingProfile.id;
      } else {
        // Create auth user first
        const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
          email: profileEmail,
          password: password,
          email_confirm: true,
          user_metadata: {
            full_name: `Demo Student ${i}`,
          }
        });

        if (authError || !authUser.user) {
          console.error(`Auth user creation failed for student ${i}:`, authError?.message);
          continue;
        }

        // Create profile with auth user ID
        const { data: newProfile, error: profileError } = await supabase
          .from('profiles')
          .insert({
            id: authUser.user.id,
            tenant_id,
            school_id,
            full_name: `Demo Student ${i}`,
            email: profileEmail,
            phone: `+254700000${i.toString().padStart(3, '0')}`,
            date_of_birth: `${2000 + ((i % 9) + 1)}-${((i % 12) + 1).toString().padStart(2, '0')}-15`,
            gender: i % 2 === 0 ? 'male' : 'female',
          })
          .select('id')
          .single();

        if (profileError || !newProfile) {
          console.error(`Profile creation failed for student ${i}:`, profileError?.message);
          continue;
        }

        studentProfileId = newProfile.id;
      }

      if (!studentProfileId) continue;

      // Create student record and capture ID
      const { data: newStudent, error: studentError } = await supabase
        .from('students')
        .insert({
          profile_id: studentProfileId,
          admission_number: admNo,
          admission_date: '2024-09-01',
          status: 'active',
          guardian_name: `Guardian ${i}`,
          guardian_phone: `+254700000${i.toString().padStart(3, '0')}`,
          guardian_email: `guardian${i}@demo.school`,
          guardian_relationship: i % 3 === 0 ? 'Father' : i % 3 === 1 ? 'Mother' : 'Guardian',
        })
        .select('id')
        .single();

      if (studentError || !newStudent) {
        console.error(`Student record creation failed for ${admNo}:`, studentError?.message);
        continue;
      }

      // Enroll student (use the student.id, not profile_id)
      if (classSections.length > 0) {
        const classIdx = (i - 1) % classSections.length;
        await supabase
          .from('enrollments')
          .insert({
            student_id: newStudent.id,
            class_section_id: classSections[classIdx].id,
            academic_year_id: academicYear.id,
            enrollment_date: '2024-09-01',
            status: 'active',
          });
      }

      studentCount++;
    }
    summary.students = studentCount;

    // 8. Demo Staff (15 staff members) - Create real auth users
    let staffCount = 0;
    const staffRoles = [
      { name: 'Principal', role: 'principal', dept_idx: null, empNo: 'STAFF2024001' },
      { name: 'Vice Principal', role: 'admin', dept_idx: null, empNo: 'STAFF2024002' },
      { name: 'Finance Officer', role: 'finance', dept_idx: null, empNo: 'STAFF2024003' },
      { name: 'Exam Officer', role: 'exam_officer', dept_idx: null, empNo: 'STAFF2024004' },
      { name: 'Math Teacher 1', role: 'teacher', dept_idx: 0, empNo: 'STAFF2024005' },
      { name: 'Math Teacher 2', role: 'teacher', dept_idx: 0, empNo: 'STAFF2024006' },
      { name: 'Science Teacher 1', role: 'teacher', dept_idx: 1, empNo: 'STAFF2024007' },
      { name: 'Science Teacher 2', role: 'teacher', dept_idx: 1, empNo: 'STAFF2024008' },
      { name: 'English Teacher', role: 'teacher', dept_idx: 2, empNo: 'STAFF2024009' },
      { name: 'History Teacher', role: 'teacher', dept_idx: 3, empNo: 'STAFF2024010' },
      { name: 'PE Teacher', role: 'teacher', dept_idx: 4, empNo: 'STAFF2024011' },
      { name: 'Arts Teacher', role: 'teacher', dept_idx: 5, empNo: 'STAFF2024012' },
      { name: 'Librarian', role: 'admin', dept_idx: null, empNo: 'STAFF2024013' },
      { name: 'IT Support', role: 'admin', dept_idx: null, empNo: 'STAFF2024014' },
      { name: 'School Nurse', role: 'admin', dept_idx: null, empNo: 'STAFF2024015' },
    ];

    for (let i = 0; i < staffRoles.length; i++) {
      const staff = staffRoles[i];
      const staffEmail = `${staff.empNo.toLowerCase()}@demo.school`;
      const password = `Demo@Staff${i + 1}`;

      const { data: existingStaff } = await supabase
        .from('staff')
        .select('id')
        .eq('employee_number', staff.empNo)
        .maybeSingle();

      if (existingStaff) continue;

      // Check if profile exists
      let staffProfileId: string | null = null;
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', staffEmail)
        .maybeSingle();

      if (existingProfile) {
        staffProfileId = existingProfile.id;
      } else {
        // Create auth user first
        const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
          email: staffEmail,
          password: password,
          email_confirm: true,
          user_metadata: {
            full_name: staff.name,
          }
        });

        if (authError || !authUser.user) {
          console.error(`Auth user creation failed for staff ${staff.name}:`, authError?.message);
          continue;
        }

        // Create profile with auth user ID
        const { data: newProfile, error: profileError } = await supabase
          .from('profiles')
          .insert({
            id: authUser.user.id,
            tenant_id,
            school_id,
            full_name: staff.name,
            email: staffEmail,
            phone: `+254710000${(i + 1).toString().padStart(3, '0')}`,
            gender: i % 2 === 0 ? 'male' : 'female',
          })
          .select('id')
          .single();

        if (profileError || !newProfile) {
          console.error(`Profile creation failed for staff ${staff.name}:`, profileError?.message);
          continue;
        }

        staffProfileId = newProfile.id;
      }

      if (!staffProfileId) continue;

      const dept = staff.dept_idx !== null && departments.length > staff.dept_idx
        ? departments[staff.dept_idx]
        : null;

      // Create staff record
      const { error: staffError } = await supabase
        .from('staff')
        .insert({
          profile_id: staffProfileId,
          employee_number: staff.empNo,
          hire_date: '2024-01-01',
          department_id: dept ? dept.id : null,
          qualification: 'Bachelor of Education',
          specialization: dept ? dept.name : 'Administration',
        });

      if (staffError) {
        const errorMessage = staffError instanceof Error ? staffError.message : "Unknown error";
        console.error(`Staff record creation failed for ${staff.name}:`, errorMessage);
        continue;
      }

      // Assign roles
      await supabase
        .from('user_roles')
        .insert({
          user_id: staffProfileId,
          role: staff.role,
          school_id: school_id,
        });

      staffCount++;
    }
    summary.staff = staffCount;

    // 9. Get staff and student IDs for linking
    const { data: allStaff } = await supabase
      .from('staff')
      .select('id, profile_id, department_id')
      .in('employee_number', staffRoles.map(s => s.empNo));

    const { data: allStudents } = await supabase
      .from('students')
      .select('id, profile_id')
      .like('admission_number', 'STU2024%');

    const teachers = allStaff?.filter(s => s.department_id) || [];

    // Ensure enrollments exist for all students (idempotent)
    if (allStudents && classSections.length > 0) {
      for (let idx = 0; idx < allStudents.length; idx++) {
        const stu = allStudents[idx];
        const { data: hasEnroll } = await supabase
          .from('enrollments')
          .select('id')
          .eq('student_id', stu.id)
          .eq('academic_year_id', academicYear.id)
          .maybeSingle();
        if (!hasEnroll) {
          const classIdx = idx % classSections.length;
          await supabase
            .from('enrollments')
            .insert({
              student_id: stu.id,
              class_section_id: classSections[classIdx].id,
              academic_year_id: academicYear.id,
              enrollment_date: '2024-09-01',
              status: 'active',
            });
        }
      }
    }

    // 10. Timetable Slots
    let timetableCount = 0;
    if (currentTerm && teachers.length > 0) {
      for (const classSection of classSections) {
        // Get courses for this class's program
        const classCourses = courses.filter(c => c.program_id === classSection.program_id);

        for (let day = 1; day <= 5; day++) { // Monday to Friday
          for (let slot = 0; slot < Math.min(3, classCourses.length); slot++) {
            const course = classCourses[slot % classCourses.length];
            const teacher = teachers[slot % teachers.length];

            const startHour = 8 + (slot * 2);

            const { data: existing } = await supabase
              .from('timetable_slots')
              .select('id')
              .eq('class_section_id', classSection.id)
              .eq('term_id', currentTerm.id)
              .eq('day_of_week', day)
              .eq('course_id', course.id)
              .maybeSingle();

            if (!existing) {
              await supabase
                .from('timetable_slots')
                .insert({
                  class_section_id: classSection.id,
                  course_id: course.id,
                  teacher_id: teacher?.profile_id,
                  term_id: currentTerm.id,
                  day_of_week: day,
                  start_time: `${startHour.toString().padStart(2, '0')}:00`,
                  end_time: `${(startHour + 1).toString().padStart(2, '0')}:30`,
                  room: `Room ${Math.floor(Math.random() * 20) + 1}`,
                });
              timetableCount++;
            }
          }
        }
      }
    }
    summary.timetable_slots = timetableCount;

    // 11. Assessments & Grades
    let assessmentCount = 0;
    let gradeCount = 0;

    if (currentTerm) {
      for (const classSection of classSections) {
        const classCourses = courses.filter(c => c.program_id === classSection.program_id);

        for (const course of classCourses) {
          // Create 2 assessments per course (CAT and Exam)
          const assessmentTypes = [
            { name: 'CAT 1', type: 'cat', marks: 30, passing: 15, date: '2024-10-15' },
            { name: 'End Term Exam', type: 'exam', marks: 70, passing: 35, date: '2024-12-05' }
          ];

          for (const aType of assessmentTypes) {
            const { data: existing } = await supabase
              .from('assessments')
              .select('id')
              .eq('class_section_id', classSection.id)
              .eq('course_id', course.id)
              .eq('term_id', currentTerm.id)
              .eq('name', aType.name)
              .maybeSingle();

            let assessmentId = existing?.id;

            if (!existing) {
              const { data: newAssessment } = await supabase
                .from('assessments')
                .insert({
                  class_section_id: classSection.id,
                  course_id: course.id,
                  term_id: currentTerm.id,
                  name: aType.name,
                  assessment_type: aType.type,
                  date: aType.date,
                  total_marks: aType.marks,
                  passing_marks: aType.passing,
                  status: 'released',
                })
                .select('id')
                .single();

              assessmentId = newAssessment?.id;
              if (assessmentId) assessmentCount++;
            }

            // Add grades for enrolled students
            if (assessmentId && allStudents) {
              const { data: enrolledStudents } = await supabase
                .from('enrollments')
                .select('student_id')
                .eq('class_section_id', classSection.id)
                .eq('academic_year_id', academicYear.id);

              for (const enrollment of enrolledStudents || []) {
                const { data: existingGrade } = await supabase
                  .from('grades')
                  .select('id')
                  .eq('assessment_id', assessmentId)
                  .eq('student_id', enrollment.student_id)
                  .maybeSingle();

                if (!existingGrade) {
                  // Random score between 40-95% of total marks
                  const minScore = aType.marks * 0.4;
                  const maxScore = aType.marks * 0.95;
                  const score = Math.floor(Math.random() * (maxScore - minScore) + minScore);
                  const grade = score >= aType.marks * 0.8 ? 'A' :
                               score >= aType.marks * 0.7 ? 'B' :
                               score >= aType.marks * 0.6 ? 'C' :
                               score >= aType.marks * 0.5 ? 'D' : 'E';

                  await supabase
                    .from('grades')
                    .insert({
                      assessment_id: assessmentId,
                      student_id: enrollment.student_id,
                      score: score,
                      grade: grade,
                      remarks: score >= aType.passing ? 'Good performance' : 'Needs improvement',
                    });
                  gradeCount++;
                }
              }
            }
          }
        }
      }
    }
    summary.assessments = assessmentCount;
    summary.grades = gradeCount;

    // 12. Attendance Sessions & Records
    let attendanceSessionCount = 0;
    let attendanceRecordCount = 0;

    if (allStudents) {
      // Create attendance for past 10 school days
      for (let dayOffset = 10; dayOffset > 0; dayOffset--) {
        const attendanceDate = new Date('2024-11-01');
        attendanceDate.setDate(attendanceDate.getDate() - dayOffset);
        const dateStr = attendanceDate.toISOString().split('T')[0];

        for (const classSection of classSections) {
          const { data: existingSession } = await supabase
            .from('attendance_sessions')
            .select('id')
            .eq('class_section_id', classSection.id)
            .eq('date', dateStr)
            .maybeSingle();

          let sessionId = existingSession?.id;

          if (!existingSession) {
            const { data: newSession } = await supabase
              .from('attendance_sessions')
              .insert({
                class_section_id: classSection.id,
                date: dateStr,
                session_type: 'morning',
              })
              .select('id')
              .single();

            sessionId = newSession?.id;
            if (sessionId) attendanceSessionCount++;
          }

          if (sessionId) {
            const { data: enrolledStudents } = await supabase
              .from('enrollments')
              .select('student_id')
              .eq('class_section_id', classSection.id)
              .eq('academic_year_id', academicYear.id);

            for (const enrollment of enrolledStudents || []) {
              const { data: existingRecord } = await supabase
                .from('attendance_records')
                .select('id')
                .eq('session_id', sessionId)
                .eq('student_id', enrollment.student_id)
                .maybeSingle();

              if (!existingRecord) {
                // 90% present, 5% absent, 5% late
                const rand = Math.random();
                const status = rand < 0.9 ? 'present' : rand < 0.95 ? 'absent' : 'late';

                await supabase
                  .from('attendance_records')
                  .insert({
                    session_id: sessionId,
                    student_id: enrollment.student_id,
                    status: status,
                  });
                attendanceRecordCount++;
              }
            }
          }
        }
      }
    }
    summary.attendance_sessions = attendanceSessionCount;
    summary.attendance_records = attendanceRecordCount;

    // 13. Fee Profiles
    let feeProfileCount = 0;

    if (allTerms && classSections.length > 0) {
      for (const term of allTerms) {
        for (const classSection of classSections) {
          // Tuition fee
          const { data: existingTuition } = await supabase
            .from('fee_profiles')
            .select('id')
            .eq('class_section_id', classSection.id)
            .eq('term_id', term.id)
            .eq('name', `${classSection.name} - Tuition Fee`)
            .maybeSingle();

          if (!existingTuition) {
            await supabase
              .from('fee_profiles')
              .insert({
                tenant_id,
                school_id,
                name: `${classSection.name} - Tuition Fee`,
                description: `Term tuition fee for ${classSection.name}`,
                amount: 25000,
                class_section_id: classSection.id,
                term_id: term.id,
                is_mandatory: true,
              });
            feeProfileCount++;
          }

          // Activity fee
          const { data: existingActivity } = await supabase
            .from('fee_profiles')
            .select('id')
            .eq('class_section_id', classSection.id)
            .eq('term_id', term.id)
            .eq('name', `${classSection.name} - Activity Fee`)
            .maybeSingle();

          if (!existingActivity) {
            await supabase
              .from('fee_profiles')
              .insert({
                tenant_id,
                school_id,
                name: `${classSection.name} - Activity Fee`,
                description: `Co-curricular activities and sports`,
                amount: 5000,
                class_section_id: classSection.id,
                term_id: term.id,
                is_mandatory: false,
              });
            feeProfileCount++;
          }
        }
      }
    }
    summary.fee_profiles = feeProfileCount;

    // 14. Invoices and Payments
    let invoiceCount = 0;
    let paymentCount = 0;

    if (currentTerm && allStudents) {
      // Get all fee profiles for current term
      const { data: currentTermFees } = await supabase
        .from('fee_profiles')
        .select('*')
        .eq('term_id', currentTerm.id);

      for (const student of allStudents) {
        // Get student's class enrollment
        const { data: enrollment } = await supabase
          .from('enrollments')
          .select('class_section_id')
          .eq('student_id', student.id)
          .eq('academic_year_id', academicYear.id)
          .maybeSingle();

        if (!enrollment) continue;

        // Check if invoice exists
        const { data: existingInvoice } = await supabase
          .from('invoices')
          .select('id')
          .eq('student_id', student.id)
          .eq('term_id', currentTerm.id)
          .maybeSingle();

        if (existingInvoice) continue;

        // Get applicable fees for this class
        const applicableFees = currentTermFees?.filter(
          f => f.class_section_id === enrollment.class_section_id
        ) || [];

        if (applicableFees.length === 0) continue;

        const totalAmount = applicableFees.reduce((sum, f) => sum + f.amount, 0);

        // Random payment status: 50% paid, 30% partial, 20% unpaid
        const paymentRand = Math.random();
        let paidAmount = 0;
        let invoiceStatus = 'pending';

        if (paymentRand > 0.8) {
          paidAmount = totalAmount; // Fully paid
          invoiceStatus = 'paid';
        } else if (paymentRand > 0.5) {
          paidAmount = Math.floor(totalAmount * (0.3 + Math.random() * 0.4)); // 30-70% paid
          invoiceStatus = 'partial';
        }

        // Create invoice
        const invoiceNumber = `INV-${(1000 + invoiceCount).toString().padStart(5, '0')}`;
        const dueDate = new Date('2024-11-30').toISOString().split('T')[0];

        const { data: newInvoice } = await supabase
          .from('invoices')
          .insert({
            student_id: student.id,
            term_id: currentTerm.id,
            invoice_number: invoiceNumber,
            total_amount: totalAmount,
            paid_amount: paidAmount,
            status: invoiceStatus,
            due_date: dueDate,
            notes: 'Term fee invoice',
          })
          .select('id')
          .single();

        if (newInvoice) {
          invoiceCount++;

          // Create invoice items
          for (const fee of applicableFees) {
            await supabase
              .from('invoice_items')
              .insert({
                invoice_id: newInvoice.id,
                fee_profile_id: fee.id,
                description: fee.name,
                amount: fee.amount,
              });
          }

          // Create payment if partially or fully paid
          if (paidAmount > 0) {
            const paymentMethod = Math.random() > 0.5 ? 'mpesa' : 'cash';
            const paymentRef = `PAY-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
            const txnRef = `TXN-${Math.random().toString(36).substr(2, 12).toUpperCase()}`;
            const paidAt = new Date(Date.now() - Math.random() * 20 * 24 * 60 * 60 * 1000).toISOString();

            await supabase
              .from('payments')
              .insert({
                invoice_id: newInvoice.id,
                amount: paidAmount,
                method: paymentMethod,
                status: 'completed',
                payment_reference: paymentRef,
                transaction_ref: txnRef,
                paid_at: paidAt,
                processed_at: paidAt,
                phone_number: paymentMethod === 'mpesa' ? `+254700000${Math.floor(Math.random() * 999).toString().padStart(3, '0')}` : null,
              });
            paymentCount++;
          }
        }
      }
    }
    summary.invoices = invoiceCount;
    summary.payments = paymentCount;

    // Compute totals for summary (not just newly created)
    const getCount = async (table: string) => {
      const { count } = await supabase.from(table).select('id', { count: 'exact', head: true });
      return count || 0;
    };

    summary.students = await getCount('students');
    summary.staff = await getCount('staff');
    summary.enrollments = await getCount('enrollments');
    summary.assessments = await getCount('assessments');
    summary.grades = await getCount('grades');
    summary.attendance_sessions = await getCount('attendance_sessions');
    summary.attendance_records = await getCount('attendance_records');
    summary.fee_profiles = await getCount('fee_profiles');
    summary.invoices = await getCount('invoices');
    summary.payments = await getCount('payments');

    console.log('Demo data seeded successfully:', summary);

    return new Response(
      JSON.stringify({ success: true, summary }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error seeding demo data:', error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
