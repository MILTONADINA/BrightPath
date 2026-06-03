import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
const API_URL = 'http://localhost:3000';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function main() {
  try {
    console.log('1. Setting up Test Data via Prisma...');

    const adminEmail = 'admin@test.schoolhub';
    const profile = await prisma.profiles.findFirst({
      where: { email: adminEmail },
    });

    if (!profile || !profile.tenant_id) {
      throw new Error('Admin profile or tenant not found via Prisma');
    }
    const tenantId = profile.tenant_id;
    console.log('   Tenant ID:', tenantId);

    const org = await prisma.organizations.findFirst({
      where: { tenant_id: tenantId },
    });
    if (!org) throw new Error('Organization not found in DB');
    console.log('   Org ID:', org.id);

    let year = await prisma.academic_years.findFirst({
      where: { tenant_id: tenantId, is_current: true },
    });
    if (!year) {
      year = await prisma.academic_years.findFirst({
        where: { tenant_id: tenantId },
      });
      if (!year) {
        year = await prisma.academic_years.create({
          data: {
            tenant_id: tenantId,
            name: '2025',
            start_date: new Date('2025-01-01'),
            end_date: new Date('2025-12-31'),
            is_current: true,
            status: 'active',
          },
        });
      }
    }

    let grade = await prisma.grade_levels.findFirst({
      where: { tenant_id: tenantId },
    });
    if (!grade) {
      grade = await prisma.grade_levels.create({
        data: {
          tenant_id: tenantId,
          name: 'Test Grade 1',
          code: 'TG1',
          level: 1,
          education_level: 'Primary',
        },
      });
    }

    console.log('2. Logging in via Supabase...');
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email: adminEmail,
        password: 'Test@2025!',
      });

    if (authError || !authData.session)
      throw new Error(`Login failed: ${authError?.message}`);
    const token = authData.session.access_token;
    console.log('   Token acquired.');

    // 3. Create Class via fetch
    const newClass = {
      name: 'Test Class Alpha',
      code: 'TCA-001',
      organization_id: org.id,
      academic_year_id: year.id,
      grade_level_id: grade.id,
      capacity: 30,
      room_number: '101',
    };

    console.log('3. Creating Class via API...', newClass);
    const createRes = await fetch(`${API_URL}/classes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(newClass),
    });

    if (!createRes.ok) {
      const txt = await createRes.text();
      throw new Error(`Create Failed: ${createRes.status} ${txt}`);
    }
    const createData: any = await createRes.json();
    console.log('   Response ID:', createData.id);
    const classId = createData.id;

    // 4. Get Class List
    console.log('4. Fetching Class List via API...');
    const listRes = await fetch(`${API_URL}/classes`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const classes: any[] = await listRes.json();
    const created = classes.find((c: any) => c.id === classId);

    if (created) {
      console.log('   Class found in list:', created.name);
    } else {
      console.error('   Class NOT found in list!');
    }

    // 5. Delete Class
    console.log('5. Deleting Class via API:', classId);
    const deleteRes = await fetch(`${API_URL}/classes/${classId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log('   Delete Response:', deleteRes.status);

    console.log('SUCCESS: Classes Verification Complete');
  } catch (error: any) {
    console.error('Error:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(console.error);
