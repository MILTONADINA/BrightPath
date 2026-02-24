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

    // Find/Create Class
    let cls = await prisma.classes.findFirst({
      where: { tenant_id: tenantId, name: 'Attendance Test Class' },
    });

    if (!cls) {
      cls = await prisma.classes.create({
        data: {
          tenant_id: tenantId,
          organization_id: org.id,
          academic_year_id: year.id,
          grade_level_id: grade.id,
          name: 'Attendance Test Class',
          code: 'ATT-101',
          capacity: 30,
          // status field removed
        },
      });
      console.log('   Created Test Class:', cls.id);
    } else {
      console.log('   Found Test Class:', cls.id);
    }

    // Find/Create Student
    let student = await prisma.students.findFirst({
      where: { tenant_id: tenantId, admission_number: 'ATT-STUD-001' },
    });

    if (!student) {
      student = await prisma.students.create({
        data: {
          tenant_id: tenantId,
          organization_id: org.id,
          first_name: 'Attendance',
          last_name: 'Student',
          admission_number: 'ATT-STUD-001',
          date_of_birth: new Date('2015-01-01'),
          gender: 'female',
          current_status: 'active',
          enrollment_date: new Date(),
        },
      });
      console.log('   Created Test Student:', student.id);
    } else {
      console.log('   Found Test Student:', student.id);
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

    // 3. Mark Bulk Attendance via fetch
    console.log('3. Marking Bulk Attendance via API...');
    const payload = {
      classId: cls.id,
      date: new Date().toISOString().split('T')[0],
      studentIds: [student.id],
      status: 'present',
    };

    const res = await fetch(`${API_URL}/attendance/records/bulk`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`API call failed: ${res.status} ${txt}`);
    }
    console.log('   API Success');

    // 4. Verify in Database
    console.log('4. Verifying in Database...');
    const record = await prisma.attendance_records.findFirst({
      where: {
        class_id: cls.id,
        tenant_id: tenantId,
      },
      orderBy: { created_at: 'desc' },
      include: { attendance_entries: true },
    });

    if (!record) throw new Error('Attendance Record not created in DB');
    console.log('   Record found:', record.id);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const entry = record.attendance_entries.find(
      (e: any) => e.student_id === student.id,
    );
    if (!entry) throw new Error('Student Entry not found in Record');
    if (entry.status !== 'present')
      throw new Error(
        `Status mismatch. Expected 'present', got '${entry.status}'`,
      );

    console.log('   Student Entry Verified: Present');

    // Cleanup
    await prisma.attendance_entries.deleteMany({
      where: { attendance_record_id: record.id },
    });
    await prisma.attendance_records.delete({ where: { id: record.id } });
    console.log('   Cleanup: Deleted test record.');

    console.log('VERIFICATION SUCCESSFUL');
  } catch (error: any) {
    console.error('Error description:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(console.error);
