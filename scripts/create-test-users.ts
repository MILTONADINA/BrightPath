/**
 * Test User Creation Script
 * Creates test accounts for all user roles in the system
 *
 * Usage:
 *   npx tsx scripts/create-test-users.ts
 *
 * Or run via Supabase Edge Function or direct database access
 */

import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';

// Load environment variables from .env files
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

// Try loading .env.local first (for local development), then .env
const envLocalPath = join(projectRoot, '.env.local');
const envPath = join(projectRoot, '.env');

if (existsSync(envLocalPath)) {
  config({ path: envLocalPath });
  console.log('✅ Loaded environment variables from .env.local\n');
} else if (existsSync(envPath)) {
  config({ path: envPath });
  console.log('✅ Loaded environment variables from .env\n');
} else {
  // Try default .env location
  config();
}

// Get environment variables
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  console.error('Set these in your .env file or environment variables');
  process.exit(1);
}

// Create admin client (bypasses RLS)
const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

interface TestUser {
  email: string;
  password: string;
  fullName: string;
  role: string;
  phone?: string;
  schoolName?: string;
  tenantId?: string;
  schoolId?: string;
}

const TEST_USERS: TestUser[] = [
  // Platform Admin
  {
    email: 'platform.admin@test.schoolhub',
    password: 'Test@2025!',
    fullName: 'Platform Administrator',
    role: 'platform_admin',
    phone: '+254712000000'
  },
  // Owner (for multi-school organizations)
  {
    email: 'owner@test.schoolhub',
    password: 'Test@2025!',
    fullName: 'Organization Owner',
    role: 'owner',
    phone: '+254712000001',
    schoolName: 'Test Organization'
  },
  // Principal
  {
    email: 'principal@test.schoolhub',
    password: 'Test@2025!',
    fullName: 'Dr. Principal Test',
    role: 'principal',
    phone: '+254712000002',
    schoolName: 'Test School'
  },
  // Admin
  {
    email: 'admin@test.schoolhub',
    password: 'Test@2025!',
    fullName: 'School Administrator',
    role: 'admin',
    phone: '+254712000003',
    schoolName: 'Test School'
  },
  // Exam Officer
  {
    email: 'exam.officer@test.schoolhub',
    password: 'Test@2025!',
    fullName: 'Exam Officer Test',
    role: 'exam_officer',
    phone: '+254712000004',
    schoolName: 'Test School'
  },
  // Finance Officer
  {
    email: 'finance@test.schoolhub',
    password: 'Test@2025!',
    fullName: 'Finance Officer Test',
    role: 'finance',
    phone: '+254712000005',
    schoolName: 'Test School'
  },
  // HOD (Head of Department)
  {
    email: 'hod@test.schoolhub',
    password: 'Test@2025!',
    fullName: 'HOD Mathematics',
    role: 'hod',
    phone: '+254712000006',
    schoolName: 'Test School'
  },
  // Teacher
  {
    email: 'teacher@test.schoolhub',
    password: 'Test@2025!',
    fullName: 'Teacher Test',
    role: 'teacher',
    phone: '+254712000007',
    schoolName: 'Test School'
  },
  // Parent
  {
    email: 'parent@test.schoolhub',
    password: 'Test@2025!',
    fullName: 'Parent Test',
    role: 'parent',
    phone: '+254712000008',
    schoolName: 'Test School'
  },
  // Student
  {
    email: 'student@test.schoolhub',
    password: 'Test@2025!',
    fullName: 'Student Test',
    role: 'student',
    phone: '+254712000009',
    schoolName: 'Test School'
  }
];

async function createTestUser(user: TestUser): Promise<{ success: boolean; userId?: string; error?: string }> {
  try {
    console.log(`Creating user: ${user.email} (${user.role})...`);

    // Check if user already exists
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    const existingUser = existingUsers.users.find(u => u.email === user.email);

    let userId: string;

    if (existingUser) {
      console.log(`  User already exists, using existing ID: ${existingUser.id}`);
      userId = existingUser.id;
    } else {
      // Create auth user
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: user.email,
        password: user.password,
        email_confirm: true,
        user_metadata: {
          full_name: user.fullName,
          role: user.role
        }
      });

      if (authError) {
        throw new Error(`Auth creation failed: ${authError.message}`);
      }

      if (!authData.user) {
        throw new Error('No user returned from auth creation');
      }

      userId = authData.user.id;
      console.log(`  Created auth user: ${userId}`);
    }

    // For platform_admin, we need special handling
    if (user.role === 'platform_admin') {
      // Try to insert into platform_admins table if it exists
      try {
        const { error: platformAdminError } = await supabaseAdmin
          .from('platform_admins')
          .insert({
            user_id: userId,
            is_active: true
          })
          .select()
          .single();

        if (platformAdminError && !platformAdminError.message.includes('duplicate')) {
          console.log(`  Note: Could not insert into platform_admins: ${platformAdminError.message}`);
        } else {
          console.log(`  Added to platform_admins table`);
        }
      } catch (err) {
        console.log(`  Note: platform_admins table may not exist or be accessible`);
      }

      return { success: true, userId };
    }

    // For other roles, we need tenant and school
    // First, check if profile exists
    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('id, tenant_id, school_id')
      .eq('id', userId)
      .maybeSingle();

    if (existingProfile) {
      console.log(`  Profile already exists`);

      // Get or create tenant and school if profile is missing them
      let tenantId = existingProfile.tenant_id || user.tenantId;
      let schoolId = existingProfile.school_id || user.schoolId;

      // If profile is missing tenant_id or school_id, we need to get/create them
      if (!tenantId || !schoolId) {
        // First, get or create organization (required for tenant)
        const { data: orgs } = await supabaseAdmin
          .from('organizations')
          .select('id')
          .eq('name', 'Test Organization')
          .limit(1);

        let orgId: string;
        if (orgs && orgs.length > 0) {
          orgId = orgs[0].id;
          console.log(`  Using existing organization: ${orgId}`);
        } else {
          const { data: newOrg, error: orgError } = await supabaseAdmin
            .from('organizations')
            .insert({
              name: 'Test Organization',
              currency: 'KES'
            })
            .select()
            .single();

          if (orgError) throw new Error(`Organization creation failed: ${orgError.message}`);
          orgId = newOrg.id;
          console.log(`  Created organization: ${orgId}`);
        }

        // Find existing test tenant/school or create new
        const { data: tenants } = await supabaseAdmin
          .from('tenants')
          .select('id')
          .eq('name', 'Test Tenant')
          .limit(1);

        if (tenants && tenants.length > 0) {
          tenantId = tenants[0].id;
          console.log(`  Using existing tenant: ${tenantId}`);
        } else {
          // Create tenant (requires organization_id)
          const { data: newTenant, error: tenantError } = await supabaseAdmin
            .from('tenants')
            .insert({
              name: 'Test Tenant',
              organization_id: orgId,
              country_code: 'KE',
              currency: 'KES',
              institution_level: 'secondary'
            })
            .select()
            .single();

          if (tenantError) throw new Error(`Tenant creation failed: ${tenantError.message}`);
          tenantId = newTenant.id;
          console.log(`  Created tenant: ${tenantId}`);
        }

        // Find or create school
        const { data: schools } = await supabaseAdmin
          .from('schools')
          .select('id')
          .eq('tenant_id', tenantId)
          .eq('name', user.schoolName || 'Test School')
          .limit(1);

        if (schools && schools.length > 0) {
          schoolId = schools[0].id;
          console.log(`  Using existing school: ${schoolId}`);
        } else {
          const { data: newSchool, error: schoolError } = await supabaseAdmin
            .from('schools')
            .insert({
              tenant_id: tenantId,
              name: user.schoolName || 'Test School',
              type: 'secondary'
            })
            .select()
            .single();

          if (schoolError) throw new Error(`School creation failed: ${schoolError.message}`);
          schoolId = newSchool.id;
          console.log(`  Created school: ${schoolId}`);
        }

        // Update profile with tenant_id and school_id if missing
        if (!existingProfile.tenant_id || !existingProfile.school_id) {
          const { error: updateError } = await supabaseAdmin
            .from('profiles')
            .update({
              tenant_id: tenantId,
              school_id: schoolId
            })
            .eq('id', userId);

          if (updateError) {
            console.error(`  Warning: Failed to update profile with tenant/school: ${updateError.message}`);
          } else {
            console.log(`  Updated profile with tenant_id and school_id`);
          }
        }
      } else {
        // Use existing tenant_id and school_id from profile
        tenantId = existingProfile.tenant_id;
        schoolId = existingProfile.school_id;
      }

      // Update roles if needed
      await assignRole(userId, tenantId, schoolId, user.role);
      return { success: true, userId };
    }

    // Get or create tenant and school
    let tenantId = user.tenantId;
    let schoolId = user.schoolId;

    if (!tenantId || !schoolId) {
      // First, get or create organization (required for tenant)
      const { data: orgs } = await supabaseAdmin
        .from('organizations')
        .select('id')
        .eq('name', 'Test Organization')
        .limit(1);

      let orgId: string;
      if (orgs && orgs.length > 0) {
        orgId = orgs[0].id;
        console.log(`  Using existing organization: ${orgId}`);
      } else {
        const { data: newOrg, error: orgError } = await supabaseAdmin
          .from('organizations')
          .insert({
            name: 'Test Organization',
            currency: 'KES'
          })
          .select()
          .single();

        if (orgError) throw new Error(`Organization creation failed: ${orgError.message}`);
        orgId = newOrg.id;
        console.log(`  Created organization: ${orgId}`);
      }

      // Find existing test tenant/school or create new
      const { data: tenants } = await supabaseAdmin
        .from('tenants')
        .select('id')
        .eq('name', 'Test Tenant')
        .limit(1);

      if (tenants && tenants.length > 0) {
        tenantId = tenants[0].id;
        console.log(`  Using existing tenant: ${tenantId}`);
      } else {
        // Create tenant (requires organization_id)
        const { data: newTenant, error: tenantError } = await supabaseAdmin
          .from('tenants')
          .insert({
            name: 'Test Tenant',
            organization_id: orgId,
            country_code: 'KE',
            currency: 'KES',
            tier: 'gold',
            institution_level: 'secondary'
          })
          .select()
          .single();

        if (tenantError) throw new Error(`Tenant creation failed: ${tenantError.message}`);
        tenantId = newTenant.id;
        console.log(`  Created tenant: ${tenantId}`);
      }

      // Find or create school
      const { data: schools } = await supabaseAdmin
        .from('schools')
        .select('id')
        .eq('tenant_id', tenantId)
        .eq('name', user.schoolName || 'Test School')
        .limit(1);

      if (schools && schools.length > 0) {
        schoolId = schools[0].id;
        console.log(`  Using existing school: ${schoolId}`);
      } else {
        const { data: newSchool, error: schoolError } = await supabaseAdmin
          .from('schools')
          .insert({
            tenant_id: tenantId,
            name: user.schoolName || 'Test School',
            type: 'secondary'
          })
          .select()
          .single();

        if (schoolError) throw new Error(`School creation failed: ${schoolError.message}`);
        schoolId = newSchool.id;
        console.log(`  Created school: ${schoolId}`);
      }
    }

    // Create profile
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .insert({
        id: userId,
        tenant_id: tenantId,
        school_id: schoolId,
        full_name: user.fullName,
        email: user.email,
        phone: user.phone
      });

    if (profileError && !profileError.message.includes('duplicate')) {
      throw new Error(`Profile creation failed: ${profileError.message}`);
    }

    console.log(`  Created profile`);

    // Assign role
    await assignRole(userId, tenantId, schoolId, user.role);

    // For staff roles, create staff record
    if (['principal', 'admin', 'exam_officer', 'finance', 'hod', 'teacher'].includes(user.role)) {
      await createStaffRecord(userId, tenantId, schoolId, user);
    }

    // For student role, create student record
    if (user.role === 'student') {
      await createStudentRecord(userId, tenantId, schoolId, user);
    }

    // For parent role, create parent record
    if (user.role === 'parent') {
      await createParentRecord(userId, tenantId, schoolId, user);
    }

    console.log(`  ✓ Successfully created ${user.role}: ${user.email}`);
    return { success: true, userId };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`  ✗ Failed to create ${user.role}: ${errorMessage}`);
    return { success: false, error: errorMessage };
  }
}

async function assignRole(userId: string, tenantId: string, schoolId: string, role: string): Promise<void> {
  // Check if role already exists
  const { data: existingRole } = await supabaseAdmin
    .from('user_roles')
    .select('id')
    .eq('user_id', userId)
    .eq('tenant_id', tenantId)
    .eq('school_id', schoolId)
    .eq('role', role)
    .maybeSingle();

  if (existingRole) {
    console.log(`  Role ${role} already assigned`);
    return;
  }

  const { error: roleError } = await supabaseAdmin
    .from('user_roles')
    .insert({
      user_id: userId,
      tenant_id: tenantId,
      school_id: schoolId,
      role: role
    });

  if (roleError && !roleError.message.includes('duplicate')) {
    throw new Error(`Role assignment failed: ${roleError.message}`);
  }

  console.log(`  Assigned role: ${role}`);
}

async function createStaffRecord(userId: string, tenantId: string, schoolId: string, user: TestUser): Promise<void> {
  // Check if staff record exists
  const { data: existingStaff } = await supabaseAdmin
    .from('staff')
    .select('id')
    .eq('profile_id', userId)
    .maybeSingle();

  if (existingStaff) {
    console.log(`  Staff record already exists`);
    return;
  }

  const { error: staffError } = await supabaseAdmin
    .from('staff')
    .insert({
      profile_id: userId,
      tenant_id: tenantId,
      school_id: schoolId,
      employee_number: `EMP-${user.role.toUpperCase()}-${Date.now()}`,
      employment_type: 'full_time',
      status: 'active'
    });

  if (staffError && !staffError.message.includes('duplicate')) {
    console.log(`  Note: Could not create staff record: ${staffError.message}`);
  } else {
    console.log(`  Created staff record`);
  }
}

async function createStudentRecord(userId: string, tenantId: string, schoolId: string, user: TestUser): Promise<void> {
  // Check if student record exists
  const { data: existingStudent } = await supabaseAdmin
    .from('students')
    .select('id')
    .eq('profile_id', userId)
    .maybeSingle();

  if (existingStudent) {
    console.log(`  Student record already exists`);
    return;
  }

  const { error: studentError } = await supabaseAdmin
    .from('students')
    .insert({
      profile_id: userId,
      tenant_id: tenantId,
      school_id: schoolId,
      admission_number: `STU-${Date.now()}`,
      status: 'active'
    });

  if (studentError && !studentError.message.includes('duplicate')) {
    console.log(`  Note: Could not create student record: ${studentError.message}`);
  } else {
    console.log(`  Created student record`);
  }
}

async function createParentRecord(userId: string, tenantId: string, schoolId: string, user: TestUser): Promise<void> {
  // Parents don't need a separate record, just the profile and role
  console.log(`  Parent record (profile only)`);
}

async function main() {
  console.log('🚀 Starting test user creation...\n');

  const results = {
    success: [] as string[],
    failed: [] as { email: string; error: string }[]
  };

  for (const user of TEST_USERS) {
    const result = await createTestUser(user);
    if (result.success) {
      results.success.push(user.email);
    } else {
      results.failed.push({ email: user.email, error: result.error || 'Unknown error' });
    }
    console.log(''); // Empty line for readability
  }

  console.log('\n📊 Summary:');
  console.log(`✅ Successfully created: ${results.success.length} users`);
  console.log(`❌ Failed: ${results.failed.length} users`);

  if (results.success.length > 0) {
    console.log('\n✅ Created users:');
    results.success.forEach(email => console.log(`   - ${email}`));
  }

  if (results.failed.length > 0) {
    console.log('\n❌ Failed users:');
    results.failed.forEach(({ email, error }) => console.log(`   - ${email}: ${error}`));
  }

  console.log('\n📝 Test Credentials:');
  console.log('All users use password: Test@2025!');
  console.log('\nTest Accounts:');
  TEST_USERS.forEach(user => {
    console.log(`  ${user.role.padEnd(20)} ${user.email}`);
  });

  console.log('\n✨ Done!');
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('create-test-users.ts')) {
  main().catch(console.error);
}

export { createTestUser, TEST_USERS };

