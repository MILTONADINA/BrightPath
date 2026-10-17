
import { createClient } from '@supabase/supabase-js';
import { existsSync } from 'fs';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
// Use .env.local for local development/testing if it exists, otherwise fall back to .env
const envPath = existsSync(path.resolve(process.cwd(), '.env.local'))
  ? path.resolve(process.cwd(), '.env.local')
  : path.resolve(process.cwd(), '.env');

dotenv.config({ path: envPath });
console.log(`Loading environment from: ${envPath}`);

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

// Complete test users for all roles needed in E2E tests
// MUST match emails/passwords in e2e/helpers/auth.ts
const TEST_USERS = [
  {
    email: 'platform.admin@test.schoolhub',
    password: 'Test@2025!',
    role: 'platform_admin',
    firstName: 'Platform',
    lastName: 'Admin'
  },
  {
    email: 'owner@test.schoolhub',
    password: 'Test@2025!',
    role: 'owner',
    firstName: 'Test',
    lastName: 'Owner'
  },
  {
    email: 'principal@test.schoolhub',
    password: 'Test@2025!',
    role: 'principal',
    firstName: 'Test',
    lastName: 'Principal'
  },
  {
    email: 'admin@test.schoolhub',
    password: 'Test@2025!',
    role: 'admin',
    firstName: 'Test',
    lastName: 'Admin'
  },
  {
    email: 'finance@test.schoolhub',
    password: 'Test@2025!',
    role: 'finance',
    firstName: 'Test',
    lastName: 'Finance'
  },
  {
    email: 'finance2@test.schoolhub',
    password: 'Test@2025!',
    role: 'finance',
    firstName: 'Test',
    lastName: 'FinanceTwo'
  },
  {
    email: 'teacher@test.schoolhub',
    password: 'Test@2025!',
    role: 'teacher',
    firstName: 'Test',
    lastName: 'Teacher'
  },
  {
    email: 'exam.officer@test.schoolhub',
    password: 'Test@2025!',
    role: 'exam_officer',
    firstName: 'Test',
    lastName: 'ExamOfficer'
  },
  {
    email: 'hod@test.schoolhub',
    password: 'Test@2025!',
    role: 'hod',
    firstName: 'Test',
    lastName: 'HOD'
  },
  {
    email: 'parent@test.schoolhub',
    password: 'Test@2025!',
    role: 'parent',
    firstName: 'Test',
    lastName: 'Parent'
  },
  {
    email: 'student@test.schoolhub',
    password: 'Test@2025!',
    role: 'student',
    firstName: 'Test',
    lastName: 'Student'
  },
  // Special user for onboarding tests - onboarding NOT complete
  {
    email: 'onboarding.test@test.schoolhub',
    password: 'Test@2025!',
    role: 'admin',
    firstName: 'Onboarding',
    lastName: 'Test',
    skipOnboarding: false // Flag to NOT mark onboarding complete
  },
  // SECOND Special user for parallel onboarding tests (org-basics)
  {
    email: 'onboarding.test2@test.schoolhub',
    password: 'Test@2025!',
    role: 'admin',
    firstName: 'OnboardingTwo',
    lastName: 'Test',
    skipOnboarding: false
  },
  // Additional users for parallel integration tests
  {
    email: 'onboarding.test3@test.schoolhub',
    password: 'Test@2025!',
    role: 'admin',
    firstName: 'OnboardingThree',
    lastName: 'Test',
    skipOnboarding: false
  },
  {
    email: 'onboarding.test4@test.schoolhub',
    password: 'Test@2025!',
    role: 'admin',
    firstName: 'OnboardingFour',
    lastName: 'Test',
    skipOnboarding: false
  },
  {
    email: 'onboarding.test5@test.schoolhub',
    password: 'Test@2025!',
    role: 'admin',
    firstName: 'OnboardingFive',
    lastName: 'Test',
    skipOnboarding: false
  }
];

async function createTestUsers() {
  // ================================================================
  // STEP 0: Ensure test tenant and school exist
  // Per BLUEPRINT: Users must be linked to a tenant and school
  // ================================================================
  const testTenantId = '11111111-1111-1111-1111-111111111111';
  const testSchoolId = '22222222-2222-2222-2222-222222222222';

  // ================================================================
  // STEP -1: Clean up conflicting test data for idempotency
  // This prevents duplicate key violations on repeated runs
  // ================================================================
  console.log('Cleaning up conflicting test data for idempotency...');
  
  // Delete in correct order (child → parent to respect FK constraints)
  // 1. Delete test timetable entries first (depends on subjects)
  const { error: timetableCleanupError } = await supabase.from('timetable_entries').delete().eq('timetable_id', 'dddddddd-dddd-dddd-dddd-dddddddddddd');
  if (timetableCleanupError) throw timetableCleanupError;
  
  // 2. Delete class_subjects (depends on subjects)  
  const { error: classSubjectsCleanupError } = await supabase.from('class_subjects').delete().eq('tenant_id', testTenantId);
  if (classSubjectsCleanupError) throw classSubjectsCleanupError;
  
  // 3. Delete grades (depends on subjects and assessments)
  const { error: gradesCleanupError } = await supabase.from('grades').delete().eq('tenant_id', testTenantId);
  if (gradesCleanupError) throw gradesCleanupError;
  
  // 4. Delete test subjects with known code to avoid duplicate key on tenant_id+code
  const { error: subjectsCleanupError } = await supabase.from('subjects').delete().eq('tenant_id', testTenantId).eq('code', 'MATH101');
  if (subjectsCleanupError) throw subjectsCleanupError;
  
  console.log('✓ Cleanup complete');

  console.log('Seeding global presets...');
  
  // Seed country presets
  const { error: presetsError } = await supabase.from('country_presets').upsert([
    { id: 'KE', name: 'Kenya', currency: 'KES', timezone: 'Africa/Nairobi', education_system: '844', academic_year_start: 1, academic_year_end: 12 },
    { id: 'UG', name: 'Uganda', currency: 'UGX', timezone: 'Africa/Kampala', education_system: '844', academic_year_start: 2, academic_year_end: 11 },
    { id: 'TZ', name: 'Tanzania', currency: 'TZS', timezone: 'Africa/Dar_es_Salaam', education_system: '844', academic_year_start: 1, academic_year_end: 12 },
    { id: 'RW', name: 'Rwanda', currency: 'RWF', timezone: 'Africa/Kigali', education_system: 'CBC', academic_year_start: 1, academic_year_end: 12 },
    { id: 'NG', name: 'Nigeria', currency: 'NGN', timezone: 'Africa/Lagos', education_system: '654', academic_year_start: 9, academic_year_end: 7 },
    { id: 'ZA', name: 'South Africa', currency: 'ZAR', timezone: 'Africa/Johannesburg', education_system: 'CAPS', academic_year_start: 1, academic_year_end: 12 },
    { id: 'EG', name: 'Egypt', currency: 'EGP', timezone: 'Africa/Cairo', education_system: 'National', academic_year_start: 9, academic_year_end: 6 },
    { id: 'GH', name: 'Ghana', currency: 'GHS', timezone: 'Africa/Accra', education_system: 'National', academic_year_start: 9, academic_year_end: 6 },
    { id: 'US', name: 'United States', currency: 'USD', timezone: 'America/New_York', education_system: 'K-12', academic_year_start: 8, academic_year_end: 5 },
    { id: 'UK', name: 'United Kingdom', currency: 'GBP', timezone: 'Europe/London', education_system: 'National', academic_year_start: 9, academic_year_end: 7 }
  ], { onConflict: 'id' });
  
  if (presetsError) console.error('! Error seeding country_presets:', presetsError);
  else console.log('✓ Country presets seeded');

  console.log('Creating test tenant and school...');
  
  // Create tenant if not exists
  const { error: tenantError } = await supabase.from('tenants').upsert({
    id: testTenantId,
    name: 'Test School Network',
    type: 'standalone',
    slug: 'test-school',
    status: 'active',
    timezone: 'Africa/Nairobi',
    currency: 'KES',
    country_code: 'KE'
  }, { onConflict: 'id' });
  
  if (tenantError) {
    console.error('Error creating tenant:', tenantError);
  } else {
    console.log('✓ Test tenant created/verified');
  }

  // Create school/organization if not exists
  const { error: schoolError } = await supabase.from('organizations').upsert({
    id: testSchoolId,
    tenant_id: testTenantId,
    name: 'Test Primary School',
    type: 'primary'
  }, { onConflict: 'id' });
  
  if (schoolError) {
    console.error('Error creating school:', schoolError);
  } else {
    console.log('✓ Test school created/verified');
  }

  // ================================================================
  // STEP 0.1: Core Infrastructure (Grade Levels, Classes, Sections)
  // ================================================================
  const gradeLevelId = '55555555-5555-5555-5555-555555555555';
  const classId = '66666666-6666-6666-6666-666666666666';
  const sectionId = '77777777-7777-7777-7777-777777777777';
  const academicYearId = '88888888-8888-8888-8888-888888888888';

  console.log('Creating core infrastructure (Grade Levels, Classes, Sections)...');

  // 1. Academic Year
  const { error: ayError } = await supabase.from('academic_years').upsert({
    id: academicYearId,
    tenant_id: testTenantId,
    name: '2024-2025',
    start_date: '2024-09-01',
    end_date: '2025-06-30',
    status: 'active',
    is_current: true
  }, { onConflict: 'id' });
  if (ayError) console.error('  ! Academic Year Error:', ayError.message);
  else console.log('  ✓ Academic Year created');

  // 2. Grade Level
  const { error: glError } = await supabase.from('grade_levels').upsert({
    id: gradeLevelId,
    tenant_id: testTenantId,
    organization_id: testSchoolId,
    name: 'Grade 10',
    code: 'G10',
    level: 10,
    education_level: 'secondary',
    is_active: true
  }, { onConflict: 'id' });
  if (glError) console.error('  ! Grade Level Error:', glError.message);
  else console.log('  ✓ Grade Level created');

  // 3. Class
  const { error: clError } = await supabase.from('classes').upsert({
    id: classId,
    tenant_id: testTenantId,
    organization_id: testSchoolId,
    academic_year_id: academicYearId, // Required NOT NULL column
    name: 'Class 10A',
    code: '10A',
    grade_level_id: gradeLevelId,
    is_active: true
  }, { onConflict: 'id' });
  if (clError) console.error('  ! Class Error:', clError.message);
  else console.log('  ✓ Class created');

  // 4. Class Section
  const { error: csError } = await supabase.from('class_sections').upsert({
    id: sectionId,
    tenant_id: testTenantId,
    name: 'Section Alpha',
    code: 'ALPHA',
    grade_level_id: gradeLevelId,
    capacity: 30,
    is_active: true
  }, { onConflict: 'id' });
  if (csError) console.error('  ! Class Section Error:', csError.message);
  else console.log('  ✓ Class Section created');

  // 5. Term
  console.log('Terms Table Schema Fix: Removing school_id');
  const { error: termError } = await supabase.from('terms').upsert({
    id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    tenant_id: testTenantId,
    // school_id: testSchoolId, // Removed as it doesn't exist in schema
    academic_year_id: academicYearId,
    name: 'Term 1',
    number: 1,
    start_date: '2025-01-01',
    end_date: '2025-04-30',
    is_current: true
  }, { onConflict: 'id' });
  if (termError) console.error('Term Error:', termError);
  else console.log('✓ Term created');

  // 6. Subjects and Assessments
  const subjectId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const assessmentId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';

  console.log('Creating subjects and assessments...');

  const { error: subjectError } = await supabase.from('subjects').upsert({
    id: subjectId,
    tenant_id: testTenantId,
    name: 'Mathematics',
    code: 'MATH101'
  }, { onConflict: 'id' });

  if (subjectError) {
      console.error('  ! Subject Creation Error:', subjectError.message);
  } else {
      console.log('  ✓ Subject created: Mathematics');
  }

  const { error: csInitialError } = await supabase.from('class_subjects').upsert({
    tenant_id: testTenantId,
    class_section_id: sectionId, // Corrected to use sectionId
    subject_id: subjectId
    // academic_year_id: academicYearId // Removed: Column does not exist in class_subjects schema
  }, { onConflict: 'class_section_id,subject_id' });

  if (csInitialError) {
      console.error('  ! Class Subject Initial Error:', csInitialError.message);
  } else {
      console.log('  ✓ Class Subject initially linked');
  }

  const { error: assessError } = await supabase.from('assessments').upsert({
    id: assessmentId,
    tenant_id: testTenantId,
    term_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', // termId
    name: 'Mid-Term Exam',
    type: 'exam',
    max_marks: 100,
    due_date: '2024-10-15',
    is_published: true
  }, { onConflict: 'id' });

  if (assessError) {
      console.error('  ! Assessment Creation Error:', assessError.message);
  } else {
      console.log('  ✓ Assessment created');
  }

  // 7. Create Timetable parent record (required for timetable_entries)
  const timetableId = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
  console.log('Creating timetable and entries...');
  
  const { error: timetableError } = await supabase.from('timetables').upsert({
    id: timetableId,
    tenant_id: testTenantId,
    organization_id: testSchoolId,
    academic_year_id: academicYearId,
    term_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    name: 'Term 1 Timetable 2024-2025',
    type: 'daily', // Fixed: was 'regular', constraint only accepts 'daily' or 'exam'
    effective_from: '2024-09-01',
    effective_to: '2025-06-30',
    is_active: true
  }, { onConflict: 'id' });
  
  if (timetableError) console.error('  ! Timetable Error:', timetableError.message);
  else console.log('  ✓ Timetable created');


  console.log('Fetching roles from database...');
  const { data: roles, error: rolesError } = await supabase.from('roles').select('id, name');
  if (rolesError) {
    console.error('Error fetching roles:', rolesError);
    // Don't exit - roles table may use string-based roles now
  }

  const roleMap: Record<string, string> = {};
  if (roles) {
    roles.forEach(r => roleMap[r.name] = r.id);
    console.log('Roles found:', Object.keys(roleMap).join(', '));
  }

  console.log('Processing test users for E2E tests...\n');

  for (const user of TEST_USERS) {
    try {
      // 1. Create or get user in auth.users
      const { data: { users } } = await supabase.auth.admin.listUsers();
      const existingUser = users?.find(u => u.email === user.email);
      let userId = existingUser?.id;

      if (existingUser) {
        console.log(`✓ User ${user.email} exists. Updating metadata...`);
        const { error: updateError } = await supabase.auth.admin.updateUserById(
          existingUser.id,
          { 
            password: user.password, 
            email_confirm: true,
            user_metadata: { 
              role: user.role,
              first_name: user.firstName,
              last_name: user.lastName
            }
          }
        );
        if (updateError) throw updateError;
      } else {
        console.log(`✓ Creating user ${user.email}...`);
        const { data: created, error: createError } = await supabase.auth.admin.createUser({
          email: user.email,
          password: user.password,
          email_confirm: true,
          user_metadata: { 
            role: user.role,
            first_name: user.firstName,
            last_name: user.lastName
          }
        });
        if (createError) throw createError;
        userId = created.user?.id;
      }

      if (!userId) throw new Error(`Could not determine ID for ${user.email}`);

      // 2. Ensure record in public.users
      const { error: publicUserError } = await supabase.from('users').upsert({
        id: userId,
        email: user.email,
        first_name: user.firstName,
        last_name: user.lastName,
        status: 'active'
      });
      if (publicUserError) console.error(`  Error in public.users for ${user.role}:`, publicUserError);

      // 3. Ensure record in public.user_identity
      const { error: identityError } = await supabase.from('user_identity').upsert({
        user_id: userId,
        username: user.email.split('@')[0],
        display_name: `${user.firstName} ${user.lastName}`
      }, { onConflict: 'user_id' }); // Fixed: added onConflict for unique constraint
      if (identityError) console.error(`  Error in user_identity for ${user.role}:`, identityError);

      // 3.5 CRITICAL: Ensure record in public.profiles (required by AuthContext)
      // AuthContext queries profiles first - if missing, role-based routing fails
      // skipOnboarding logic:
      // - If skipOnboarding is undefined or not present → normal user → onboarding complete = true
      // - If skipOnboarding is false → onboarding test user → onboarding complete = false (needs to go through onboarding)
      // - If skipOnboarding is true → skip onboarding → onboarding complete = true
      const skipOnboardingFlag = user.skipOnboarding;
      const shouldHaveCompletedOnboarding = skipOnboardingFlag === undefined || skipOnboardingFlag === true;
      const { error: userProfileError } = await supabase.from('profiles').upsert({
        id: userId,
        tenant_id: testTenantId,
        school_id: testSchoolId,
        full_name: `${user.firstName} ${user.lastName}`,
        email: user.email,
        phone: null,
        gender: null,
        avatar_url: null,
        status: 'active',
        onboarding_complete: shouldHaveCompletedOnboarding,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' });
      
      if (userProfileError) console.error(`  Error in profiles for ${user.email}:`, userProfileError.message);
      else console.log(`  ✓ Profile created/updated for ${user.email}`);

      // 4. Ensure record in public.user_roles
      // Schema from 20250101000020 uses: user_id, tenant_id, school_id, role (string)
      // Map role names to match what Auth.tsx hasRole() expects
      const roleMap: Record<string, string> = {
        'owner': 'school_owner',
        'admin': 'school_admin',
        'principal': 'principal',
        'finance': 'finance_officer',
        'teacher': 'teacher',
        'exam_officer': 'exam_officer',
        'hod': 'head_of_department',
        'parent': 'parent',
        'student': 'student',
        'platform_admin': 'platform_admin'
      };
      const roleNameInDb = roleMap[user.role] || user.role;
      
      const { error: userRoleError } = await supabase.from('user_roles').upsert({
          user_id: userId,
          tenant_id: '11111111-1111-1111-1111-111111111111',
          school_id: '22222222-2222-2222-2222-222222222222', // Map organization to school_id
          role: roleNameInDb
      }, { onConflict: 'user_id,tenant_id,school_id,role' });
      
      if (userRoleError) console.error(`  Error in user_roles for ${user.role}:`, userRoleError);

      // 5. Create onboarding_state for users who need to go through onboarding flow
      // This is for users with skipOnboarding: false (onboarding test users)
      if (user.skipOnboarding === false) {
        console.log(`  Creating onboarding_state for ${user.email} (onboarding test user)...`);
        
        // Delete any existing state first to ensure clean state
        const { error: onboardingCleanupError } = await supabase.from('onboarding_state').delete().eq('user_id', userId);
        if (onboardingCleanupError) throw onboardingCleanupError;
        
        const { error: onboardingStateError } = await supabase.from('onboarding_state').insert({
          user_id: userId,
          tenant_id: testTenantId,
          persona: 'school_admin',
          current_step: 0,
          completed_at: null,
          last_updated_at: new Date().toISOString()
        });
        
        if (onboardingStateError) {
          console.error(`  ! Onboarding state error for ${user.email}:`, onboardingStateError.message);
        } else {
          console.log(`  ✓ Onboarding state created at step 0 for ${user.email}`);
        }
      }

      console.log(`  Successfully processed ${user.email} (${user.role})\n`);
      
      // 5.1 SPECIAL: Link teacher to staff and timetable_entries
      if (user.role === 'teacher') {
        const staffId = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'; // Predictable ID
        const timetableEntryId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
        console.log('  Seeding staff and timetable entries for teacher...');
        
        // Ensure staff record exists
        const { error: staffError } = await supabase.from('staff').upsert({
          id: staffId,
          tenant_id: testTenantId,
          organization_id: testSchoolId,
          user_id: userId,
          staff_number: 'STF-TEA-001',
          employee_type: 'teaching',
          designation: 'Mathematics Teacher',
          gender: 'female',
          date_of_birth: '1985-05-15',
          phone: '+254712345678',
          hire_date: new Date().toISOString()
        }, { onConflict: 'id' });
        
        if (staffError) console.error('  ! Staff Error:', staffError.message);
        else {
          console.log('  ✓ Staff record created for teacher');
          
          // Create timetable_entries linking teacher to class/subject
          // Schema: timetable_id, class_id, subject_id, teacher_id (FK to staff.id)
          const timetableId = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
          
          const { error: entryError } = await supabase.from('timetable_entries').upsert({
            id: timetableEntryId,
            tenant_id: testTenantId,
            timetable_id: timetableId,
            class_section_id: sectionId, // Fixed: use sectionId not classId
            subject_id: subjectId,
            teacher_id: staffId,
            day_of_week: 'monday',
            period_number: 1,
            start_time: '08:00:00',
            end_time: '09:00:00',
            room: 'Room 101'
          }, { onConflict: 'id' });
          
          if (entryError) console.error('  ! Timetable Entry Error:', entryError.message);
          else console.log('  ✓ Teacher assigned to Mathematics (Class 10A) via timetable_entries');
          
          // Also update class_subjects if teacher_id column exists
          const { error: csAssignError } = await supabase.from('class_subjects').upsert({
            tenant_id: testTenantId,
            class_section_id: sectionId, // Fixed: use sectionId not classId
            subject_id: subjectId,
            teacher_id: userId // Fixed: FK references users(id), not staff(id)
          }, { onConflict: 'class_section_id,subject_id' }); // Fixed constraint columns
          
          if (csAssignError) console.error('  ! Class Subject Assign Error:', csAssignError.message);
          else console.log('  ✓ Teacher linked in class_subjects');
        }
      }


      // 5. Onboarding state...      // - Administrative roles need onboarding complete to access dashboards
      // - Invited users (teacher/parent/student) also need profile but may skip onboarding steps
      // - Special: onboarding.test user should have INCOMPLETE onboarding for testing
      const rolesNeedingOnboarding = ['owner', 'admin', 'principal', 'finance', 'platform_admin'];
      
      // Check if user has skipOnboarding flag set to false (explicit incomplete state)
      const hasSkipOnboardingFlag = 'skipOnboarding' in user && user.skipOnboarding === false;
      
      if (rolesNeedingOnboarding.includes(user.role)) {
        const personaMap: Record<string, string> = {
          'owner': 'school_owner',
          'admin': 'school_admin',
          'principal': 'principal',
          'finance': 'finance_officer',
          'platform_admin': 'platform_admin'
        };
        const persona = personaMap[user.role] || user.role;

        if (hasSkipOnboardingFlag) {
          // Set onboarding at Plan Selection step (step 5) - NOT complete
          const { error: onboardingError } = await supabase.from('onboarding_state').upsert({
            user_id: userId,
            tenant_id: testTenantId,
            persona: persona,
            current_step: 1, // Start at very beginning for isolation if requested
            completed_at: null,
            last_updated_at: new Date().toISOString()
          }, { onConflict: 'user_id,persona' });
          
          if (onboardingError) {
            console.warn(`  ! Could not set onboarding_state for ${user.email}:`, onboardingError.message);
          } else {
            console.log(`  ✓ Onboarding set to step 5 (Plan Selection) for ${user.email} - for E2E testing`);
          }
        } else {
          // Mark onboarding as complete
          const { error: onboardingError } = await supabase.from('onboarding_state').upsert({
            user_id: userId,
            tenant_id: testTenantId,
            persona: persona,
            current_step: 12, // > 11 implies complete
            completed_at: new Date().toISOString()
          }, { onConflict: 'user_id,persona' });
          
          if (onboardingError) {
            console.warn(`  ! Could not set onboarding_state for ${user.email}:`, onboardingError.message);
          } else {
            console.log(`  ✓ Onboarding marked complete for ${user.email}`);
          }
        }
      } else {
        // Invited users (teacher, exam_officer, hod, parent, student) don't need onboarding
        console.log(`  ✓ Skipping onboarding for ${user.email} (invited user role)`);
      }


      // 6. Ensure profile exists (Critical for App Onboarding Check)
      // File 20 defines profiles as the key table linked to auth.users
      const { error: profileError } = await supabase.from('profiles').upsert({
        id: userId,
        tenant_id: '11111111-1111-1111-1111-111111111111',
        school_id: '22222222-2222-2222-2222-222222222222',
        full_name: user.email.split('@')[0], // e.g. 'student'
        email: user.email,
        status: 'active',
        onboarding_complete: !hasSkipOnboardingFlag,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' });

      if (profileError) {
          console.warn(`  ! Could not set profile for ${user.email}:`, profileError.message);
      } else {
          console.log(`  ✓ Profile created for ${user.email}`);
      }

      // 7. For student users, create a students table record
      if (user.role === 'student') {
        const studentId = '33333333-3333-3333-3333-333333333333'; // Fixed test student ID
        const { error: studentError } = await supabase.from('students').upsert({
          id: studentId,
          tenant_id: '11111111-1111-1111-1111-111111111111',
          organization_id: '22222222-2222-2222-2222-222222222222',
          admission_number: 'TEST-STU-001',
          first_name: 'Test',
          last_name: 'Student',
          current_status: 'active',
          enrollment_date: new Date().toISOString().split('T')[0],
          date_of_birth: '2010-01-15',
          gender: 'male',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });

        if (studentError) {
          console.warn(`  ! Could not create student record for ${user.email}:`, studentError.message);
        } else {
          console.log(`  ✓ Student record created for ${user.email}`);
          
          // Seed enrollment for the student
          console.log('  Seeding enrollment for student...');
          
          const gradeLevelId = '55555555-5555-5555-5555-555555555555';
          const sectionId = '77777777-7777-7777-7777-777777777777';
          const academicYearId = '88888888-8888-8888-8888-888888888888';
          
          // Enrollment (using class_section_id per actual schema)
          const { error: enrollError } = await supabase.from('student_enrollments').upsert({
            id: '99999999-9999-9999-9999-999999999999',
            tenant_id: testTenantId,
            student_id: studentId,
            class_section_id: sectionId, // Actual column name in schema
            academic_year_id: academicYearId,
            enrollment_date: new Date().toISOString().split('T')[0],
            status: 'enrolled', // Matches schema CHECK constraint
            grade_level_id: gradeLevelId
          }, { onConflict: 'id' });
          
          if (enrollError) console.error('  ! Enrollment Error:', enrollError.message);
          else console.log('  ✓ Student enrollment seeded');

          // Seed a grade for the student
          const subjectId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
          const assessmentId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
          
          const { error: gradeError } = await supabase.from('grades').upsert({
            student_id: studentId,
            assessment_id: assessmentId,
            subject_id: subjectId,
            tenant_id: testTenantId,
            marks_obtained: 85,
            max_marks: 100,
            percentage: 85,
            letter_grade: 'A',
            remarks: 'Excellent work!',
            entered_by: userId,
            entered_at: new Date().toISOString()
          }, { onConflict: 'assessment_id,student_id' });
          if (gradeError) throw gradeError;
          console.log('  ✓ Student grade seeded');
        }
      }

      // 8. For parent users, link to the test student
      if (user.role === 'parent') {
        const studentId = '33333333-3333-3333-3333-333333333333'; // Same test student ID
        
        // Ensure guardian record exists first (referenced by student_guardians)
        const { error: guardianRecordError } = await supabase.from('guardians').upsert({
            id: userId, // Use user ID as guardian ID for simplicity
            tenant_id: '11111111-1111-1111-1111-111111111111',
            user_id: userId,
            first_name: user.firstName,
            last_name: user.lastName,
            phone_primary: '+254700000000',
            preferred_language: 'en',
            sms_opt_in: true,
            email_opt_in: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        }, { onConflict: 'id' });
        
        if (guardianRecordError) console.error('  ! Guardian Record Error:', guardianRecordError.message);
        else console.log('  ✓ Guardian record created');

        const { error: guardianError } = await supabase.from('student_guardians').upsert({
          id: '44444444-4444-4444-4444-444444444444',
          tenant_id: '11111111-1111-1111-1111-111111111111',
          student_id: studentId,
          guardian_id: userId,
          relationship: 'guardian', // Fixed: was 'parent', constraint only accepts 'mother'/'father'/'guardian'/etc
          is_primary_contact: true, // Fixed: was is_primary
          can_pickup: true,
          is_emergency_contact: true, // Fixed: was emergency_contact
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });

        if (guardianError) {
          console.warn(`  ! Could not create guardian link for ${user.email}:`, guardianError.message);
        } else {
          console.log(`  ✓ Guardian link created for ${user.email}`);
        }
      }

      // 9. Ensure org_users record exists (needed for Owner Dashboard and others)
      const { error: orgUserError } = await supabase.from('org_users').upsert({
        user_id: userId,
        organization_id: '22222222-2222-2222-2222-222222222222', // testSchoolId
        status: 'active',
        created_at: new Date().toISOString()
      }, { onConflict: 'user_id,organization_id' });

      if (orgUserError) {
        // Log warning but don't fail, table might not exist in all schemas or might be named differently
        console.warn(`  ! Could not create org_users link for ${user.email} (This is expected if table doesn't exist):`, orgUserError.message);
      } else {
        console.log(`  ✓ Linked ${user.email} to organization in org_users`);
      }

    } catch (error) {
      console.error(`✗ Error processing ${user.email}:`, error);
    }
  }
  
  // ================================================================
  // Create sample invoice data for payment tests
  // ================================================================
  console.log('\nCreating sample invoice data for payment tests...');
  
  // Get the finance user ID for created_by field
  const { data: { users: allUsers } } = await supabase.auth.admin.listUsers();
  const financeUser = allUsers?.find(u => u.email === 'finance@test.schoolhub');
  const financeUserId = financeUser?.id;
  
  if (!financeUserId) {
    console.warn('  ! Finance user not found, skipping invoice/payment test data');
  } else {
    // Check that student exists before creating invoice/payment
    const testStudentId = '33333333-3333-3333-3333-333333333333';
    const { data: studentExists } = await supabase
      .from('students')
      .select('id')
      .eq('id', testStudentId)
      .maybeSingle();
    
    if (!studentExists) {
      console.warn('  ! Student record not found, skipping invoice/payment test data');
    } else {
      const invoiceId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  
    // Fee Structure
  const { error: feeStructureError } = await supabase.from('fee_structures').upsert({
    id: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
    tenant_id: testTenantId,
    organization_id: testSchoolId,
    name: 'Tuition Fee - Term 1',
    category: 'tuition', // Use category instead of fee_type (original schema)
    amount: 50000, // 50,000 KES
    billing_frequency: 'per_term',
    academic_year_id: academicYearId,
    is_active: true
  }, { onConflict: 'id' });
  
  if (feeStructureError) {
    console.warn('  ! Could not create fee structure:', feeStructureError.message);
  } else {
    console.log('  ✓ Fee structure created');
  }
  
  // Invoice for test student
  const { error: invoiceError } = await supabase.from('invoices').upsert({
    id: invoiceId,
    tenant_id: testTenantId,
    student_id: testStudentId,
    invoice_number: 'INV-TEST-001',
    subtotal: 50000,
    total_amount: 50000,
    amount_paid: 25000, // 25,000 KES paid (partial payment made)
    status: 'partial', // canonical invoice status (see backend/src/finance/invoice-status.ts)
    due_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    issue_date: new Date().toISOString().split('T')[0], // Schema uses 'issue_date' not 'issued_date'
    academic_year_id: academicYearId,
    created_by: financeUserId // Required field - finance user ID
  }, { onConflict: 'id' });
  
  if (invoiceError) {
    console.warn('  ! Could not create invoice:', invoiceError.message);
  } else {
    console.log('  ✓ Invoice created for test student');
  }
  
  // Sample payment record
  const { error: paymentError } = await supabase.from('payments').upsert({
    id: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
    tenant_id: testTenantId,
    student_id: testStudentId,
    invoice_id: invoiceId,
    receipt_number: 'RCP-MPESA-TEST-001', // Required field
    amount: 25000, // 25,000 KES paid
    payment_method: 'mpesa',
    status: 'completed',
    payment_reference: 'MPESA-TEST-001',
    payment_date: new Date().toISOString().split('T')[0] // Date only
  }, { onConflict: 'id' });
  
  if (paymentError) {
    console.warn('  ! Could not create payment record:', paymentError.message);
  } else {
    console.log('  ✓ Payment record created');
  }
    } // Close the else block for studentExists check
  } // Close the else block for financeUserId check
  
  console.log('\n✅ Test user setup and RBAC synchronization complete!');
}

createTestUsers();
