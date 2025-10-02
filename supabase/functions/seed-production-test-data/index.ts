import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Production Readiness Test Data Seeder
 * Creates comprehensive test dataset:
 * - 2 Organizations (Org A, Org B)
 * - 4 Schools (2 per org)
 * - ~200 students per school
 * - 8 staff roles per school
 * - 6 parents per school
 * - 2 student portal accounts per school
 */

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { mode } = await req.json(); // 'full' or 'smoke' (10 students)
    const studentCount = mode === 'smoke' ? 10 : 200;

    const results: any = {
      organizations: [],
      schools: [],
      test_accounts: [],
      summary: {},
    };

    console.log(`🌱 Starting production test data seed (${mode} mode)`);

    // 1. CREATE ORGANIZATIONS
    for (const orgName of ['Organization A', 'Organization B']) {
      const { data: org, error: orgError } = await supabase
        .from('organizations')
        .upsert({
          name: orgName,
          currency: 'KES',
          billing_contact_email: `billing@${orgName.toLowerCase().replace(' ', '')}.test`,
          billing_contact_phone: '+254700000001',
        }, { onConflict: 'name' })
        .select()
        .single();

      if (orgError) throw orgError;
      results.organizations.push(org);
      console.log(`✅ Created ${orgName}`);
    }

    // 2. CREATE SCHOOLS (2 per organization)
    const schoolsData = [
      { org_idx: 0, name: 'School A1', code: 'A1' },
      { org_idx: 0, name: 'School A2', code: 'A2' },
      { org_idx: 1, name: 'School B1', code: 'B1' },
      { org_idx: 1, name: 'School B2', code: 'B2' },
    ];

    for (const schoolData of schoolsData) {
      const org = results.organizations[schoolData.org_idx];
      
      // Create tenant
      const { data: tenant, error: tenantError } = await supabase
        .from('tenants')
        .upsert({
          name: schoolData.name,
          organization_id: org.id,
          country_code: 'KE',
          currency: 'KES',
        }, { onConflict: 'name' })
        .select()
        .single();

      if (tenantError) throw tenantError;

      // Create school
      const { data: school, error: schoolError } = await supabase
        .from('schools')
        .upsert({
          tenant_id: tenant.id,
          name: schoolData.name,
          type: 'secondary',
        }, { onConflict: 'name' })
        .select()
        .single();

      if (schoolError) throw schoolError;
      
      results.schools.push({ ...school, tenant_id: tenant.id, code: schoolData.code });
      console.log(`✅ Created ${schoolData.name}`);

      // 3. CREATE ACADEMIC STRUCTURE FOR EACH SCHOOL
      const { data: academicYear } = await supabase
        .from('academic_years')
        .upsert({
          school_id: school.id,
          tenant_id: tenant.id,
          name: '2024-2025',
          start_date: '2024-09-01',
          end_date: '2025-08-31',
          is_current: true,
        }, { onConflict: 'school_id,name' })
        .select()
        .single();

      // Create terms
      const { data: terms } = await supabase
        .from('terms')
        .upsert([
          {
            academic_year_id: academicYear!.id,
            term_number: 1,
            name: 'Term 1',
            start_date: '2024-09-01',
            end_date: '2024-12-15',
            is_current: true,
          },
          {
            academic_year_id: academicYear!.id,
            term_number: 2,
            name: 'Term 2',
            start_date: '2025-01-06',
            end_date: '2025-04-15',
            is_current: false,
          },
        ], { onConflict: 'academic_year_id,term_number' })
        .select();

      // Create departments
      const deptData = [
        { code: 'MATH', name: 'Mathematics' },
        { code: 'SCI', name: 'Science' },
        { code: 'ENG', name: 'English' },
        { code: 'HIST', name: 'History' },
      ];

      const { data: departments } = await supabase
        .from('departments')
        .upsert(
          deptData.map(d => ({
            school_id: school.id,
            code: d.code,
            name: d.name,
            description: `${d.name} Department`,
          })),
          { onConflict: 'school_id,code' }
        )
        .select();

      // Create programs
      const { data: programs } = await supabase
        .from('programs')
        .upsert([
          {
            school_id: school.id,
            name: 'Grade 9',
            level: 'secondary',
            duration_years: 1,
          },
          {
            school_id: school.id,
            name: 'Grade 10',
            level: 'secondary',
            duration_years: 1,
          },
        ], { onConflict: 'school_id,name' })
        .select();

      // Create class sections
      const { data: classSections } = await supabase
        .from('class_sections')
        .upsert([
          {
            program_id: programs![0].id,
            academic_year_id: academicYear!.id,
            name: 'Grade 9A',
            capacity: 40,
          },
          {
            program_id: programs![0].id,
            academic_year_id: academicYear!.id,
            name: 'Grade 9B',
            capacity: 40,
          },
          {
            program_id: programs![1].id,
            academic_year_id: academicYear!.id,
            name: 'Grade 10A',
            capacity: 35,
          },
        ], { onConflict: 'program_id,academic_year_id,name' })
        .select();

      // Create courses
      const { data: courses } = await supabase
        .from('courses')
        .upsert([
          {
            program_id: programs![0].id,
            department_id: departments![0].id,
            code: 'MATH101',
            name: 'Algebra I',
            credits: 4,
          },
          {
            program_id: programs![0].id,
            department_id: departments![1].id,
            code: 'SCI101',
            name: 'Biology',
            credits: 4,
          },
          {
            program_id: programs![0].id,
            department_id: departments![2].id,
            code: 'ENG101',
            name: 'English Literature',
            credits: 3,
          },
        ], { onConflict: 'program_id,code' })
        .select();

      // 4. CREATE STAFF ACCOUNTS
      const staffRoles = [
        { name: 'Principal', role: 'principal', empNo: `${schoolData.code}-PRIN` },
        { name: 'Admin', role: 'admin', empNo: `${schoolData.code}-ADMIN` },
        { name: 'Finance Officer', role: 'finance', empNo: `${schoolData.code}-FIN` },
        { name: 'Exam Officer', role: 'exam_officer', empNo: `${schoolData.code}-EXAM` },
        { name: 'HOD Mathematics', role: 'teacher', empNo: `${schoolData.code}-HOD`, dept_idx: 0, is_hod: true },
        { name: 'Teacher 1', role: 'teacher', empNo: `${schoolData.code}-TCH1`, dept_idx: 1 },
        { name: 'Teacher 2', role: 'teacher', empNo: `${schoolData.code}-TCH2`, dept_idx: 2 },
        { name: 'ICT Support', role: 'admin', empNo: `${schoolData.code}-ICT` },
      ];

      for (const staff of staffRoles) {
        const email = `${staff.empNo.toLowerCase()}@${schoolData.code.toLowerCase()}.test`;
        const password = 'Test@2024!';

        // Create auth user
        const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: `${staff.name} (${schoolData.code})` },
        });

        if (authError && !authError.message.includes('already')) {
          console.error(`Auth error for ${email}:`, authError.message);
          continue;
        }

        const userId = authUser?.user?.id || (await supabase.auth.admin.listUsers()).data.users.find(u => u.email === email)?.id;
        if (!userId) continue;

        // Create profile
        await supabase
          .from('profiles')
          .upsert({
            id: userId,
            tenant_id: tenant.id,
            school_id: school.id,
            full_name: `${staff.name} (${schoolData.code})`,
            email,
            phone: `+2547${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`,
          }, { onConflict: 'id' });

        // Create staff record
        const dept = staff.dept_idx !== undefined ? departments![staff.dept_idx] : null;
        await supabase
          .from('staff')
          .upsert({
            profile_id: userId,
            employee_number: staff.empNo,
            hire_date: '2024-01-01',
            department_id: dept?.id,
            qualification: 'Bachelor of Education',
            specialization: dept?.name || 'Administration',
          }, { onConflict: 'employee_number' });

        // Assign role
        await supabase
          .from('user_roles')
          .upsert({
            user_id: userId,
            role: staff.role,
            school_id: school.id,
          }, { onConflict: 'user_id,role' });

        // Set as HOD if applicable
        if (staff.is_hod && dept) {
          await supabase
            .from('departments')
            .update({ hod_id: userId })
            .eq('id', dept.id);
        }

        results.test_accounts.push({
          school: schoolData.code,
          role: staff.role,
          email,
          password,
          name: staff.name,
        });
      }

      console.log(`✅ Created ${staffRoles.length} staff for ${schoolData.name}`);

      // 5. CREATE STUDENTS (~200 or 10 for smoke)
      let studentCreateCount = 0;
      for (let i = 1; i <= studentCount; i++) {
        const admNo = `${schoolData.code}-STU-${i.toString().padStart(4, '0')}`;
        const email = `student${i}@${schoolData.code.toLowerCase()}.test`;
        const password = 'Test@2024!';

        // Check if exists
        const { data: existingStudent } = await supabase
          .from('students')
          .select('id')
          .eq('admission_number', admNo)
          .maybeSingle();

        if (existingStudent) continue;

        // Create auth user
        const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: `Test Student ${i}` },
        });

        if (authError && !authError.message.includes('already')) {
          console.error(`Student auth error:`, authError.message);
          continue;
        }

        const userId = authUser?.user?.id || (await supabase.auth.admin.listUsers()).data.users.find(u => u.email === email)?.id;
        if (!userId) continue;

        // Create profile
        await supabase
          .from('profiles')
          .upsert({
            id: userId,
            tenant_id: tenant.id,
            school_id: school.id,
            full_name: `Test Student ${i} (${schoolData.code})`,
            email,
            phone: `+2547${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`,
            date_of_birth: `${2008 + (i % 4)}-${((i % 12) + 1).toString().padStart(2, '0')}-15`,
            gender: i % 2 === 0 ? 'male' : 'female',
          }, { onConflict: 'id' });

        // Create student record
        const { data: newStudent } = await supabase
          .from('students')
          .insert({
            profile_id: userId,
            admission_number: admNo,
            admission_date: '2024-09-01',
            status: 'active',
            guardian_name: `Guardian ${i}`,
            guardian_phone: `+2547${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`,
            guardian_email: `guardian${i}@${schoolData.code.toLowerCase()}.test`,
            guardian_relationship: i % 3 === 0 ? 'Father' : i % 3 === 1 ? 'Mother' : 'Guardian',
          })
          .select()
          .single();

        if (newStudent) {
          // Enroll in class
          const classIdx = (i - 1) % classSections!.length;
          await supabase
            .from('enrollments')
            .upsert({
              student_id: newStudent.id,
              class_section_id: classSections![classIdx].id,
              academic_year_id: academicYear!.id,
              enrollment_date: '2024-09-01',
              status: 'active',
            }, { onConflict: 'student_id,academic_year_id' });

          studentCreateCount++;

          // Create 2 spotlight student portal accounts
          if (i <= 2) {
            results.test_accounts.push({
              school: schoolData.code,
              role: 'student',
              email,
              password,
              name: `Test Student ${i}`,
              admission_number: admNo,
            });
          }
        }
      }

      console.log(`✅ Created ${studentCreateCount} students for ${schoolData.name}`);

      // 6. CREATE PARENT ACCOUNTS (6 per school)
      for (let p = 1; p <= 6; p++) {
        const parentEmail = `parent${p}@${schoolData.code.toLowerCase()}.test`;
        const parentPassword = 'Test@2024!';

        const { data: parentAuth, error: parentAuthError } = await supabase.auth.admin.createUser({
          email: parentEmail,
          password: parentPassword,
          email_confirm: true,
          user_metadata: { full_name: `Test Parent ${p}` },
        });

        if (parentAuthError && !parentAuthError.message.includes('already')) {
          console.error(`Parent auth error:`, parentAuthError.message);
          continue;
        }

        const parentId = parentAuth?.user?.id || (await supabase.auth.admin.listUsers()).data.users.find(u => u.email === parentEmail)?.id;
        if (!parentId) continue;

        // Create parent profile
        await supabase
          .from('profiles')
          .upsert({
            id: parentId,
            tenant_id: tenant.id,
            school_id: school.id,
            full_name: `Test Parent ${p} (${schoolData.code})`,
            email: parentEmail,
            phone: `+2547${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`,
          }, { onConflict: 'id' });

        // Assign parent role
        await supabase
          .from('user_roles')
          .upsert({
            user_id: parentId,
            role: 'parent',
            school_id: school.id,
          }, { onConflict: 'user_id,role' });

        results.test_accounts.push({
          school: schoolData.code,
          role: 'parent',
          email: parentEmail,
          password: parentPassword,
          name: `Test Parent ${p}`,
          otp_channels: ['email', 'sms'],
        });
      }

      console.log(`✅ Created 6 parents for ${schoolData.name}`);
    }

    // 7. CREATE OWNER ACCOUNT
    const ownerEmail = 'owner@vendor.test';
    const ownerPassword = 'Owner@2024!';

    const { data: ownerAuth, error: ownerAuthError } = await supabase.auth.admin.createUser({
      email: ownerEmail,
      password: ownerPassword,
      email_confirm: true,
      user_metadata: { full_name: 'System Owner' },
    });

    if (!ownerAuthError || ownerAuthError.message.includes('already')) {
      const ownerId = ownerAuth?.user?.id || (await supabase.auth.admin.listUsers()).data.users.find(u => u.email === ownerEmail)?.id;
      
      if (ownerId) {
        // Create owner profile (not tied to any school)
        await supabase
          .from('profiles')
          .upsert({
            id: ownerId,
            tenant_id: results.schools[0].tenant_id,
            school_id: results.schools[0].id,
            full_name: 'System Owner',
            email: ownerEmail,
          }, { onConflict: 'id' });

        // Assign vendor/owner role
        await supabase
          .from('user_roles')
          .upsert({
            user_id: ownerId,
            role: 'vendor',
            school_id: null,
          }, { onConflict: 'user_id,role' });

        await supabase
          .from('user_roles')
          .upsert({
            user_id: ownerId,
            role: 'owner',
            school_id: results.schools[0].id,
          }, { onConflict: 'user_id,role' });

        results.test_accounts.push({
          school: 'VENDOR',
          role: 'owner',
          email: ownerEmail,
          password: ownerPassword,
          name: 'System Owner',
          totp_enabled: true,
        });
      }
    }

    results.summary = {
      mode,
      organizations: results.organizations.length,
      schools: results.schools.length,
      accounts: results.test_accounts.length,
      timestamp: new Date().toISOString(),
    };

    console.log(`✅ SEED COMPLETE!`);
    console.log(JSON.stringify(results.summary, null, 2));

    return new Response(
      JSON.stringify({
        success: true,
        ...results,
        message: `Production test data seeded successfully (${mode} mode)`,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error('❌ Seed error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});