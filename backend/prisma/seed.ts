import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

// Prisma 7 requires explicit PrismaClientOptions. Use the pg adapter
// matching PrismaService in src/prisma/prisma.service.ts.
const pool = new Pool({ connectionString: process.env.DATABASE_URL ?? '' });
const adapter = new PrismaPg(pool, { schema: 'public' });
const prisma = new PrismaClient({ adapter });

// ──────────────────────────────────────────────────────────
// Fixed IDs for deterministic seed data (idempotent upserts)
// ──────────────────────────────────────────────────────────
const ID = {
  TENANT: '11111111-1111-1111-1111-111111111111',
  ORGANIZATION: '22222222-2222-2222-2222-222222222222',
  ADMIN_USER: '33333333-3333-3333-3333-333333333333',
  TEACHER_USER: '44444444-4444-4444-4444-444444444444',
  PARENT_USER: '55555555-5555-5555-5555-555555555555',
  STUDENT_A: '66666666-6666-6666-6666-666666666666',
  STUDENT_B: '77777777-7777-7777-7777-777777777777',
  ACADEMIC_YEAR: '88888888-8888-8888-8888-888888888888',
  GRADE_LEVEL: '99999999-9999-9999-9999-999999999999',
  CLASS_SECTION: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  CLASS: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  SUBJECT: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
  TERM: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
  ASSESSMENT: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
  INVOICE: 'ffffffff-ffff-ffff-ffff-ffffffffffff',
  PAYMENT: '11111111-2222-3333-4444-555555555555',
  ENROLLMENT_A: 'aaaa1111-bbbb-cccc-dddd-eeeeeeeeeeee',
  ENROLLMENT_B: 'aaaa2222-bbbb-cccc-dddd-eeeeeeeeeeee',
  ATTENDANCE_A: 'aaaa3333-bbbb-cccc-dddd-eeeeeeeeeeee',
  ATTENDANCE_B: 'aaaa4444-bbbb-cccc-dddd-eeeeeeeeeeee',
  GRADE_A: 'aaaa5555-bbbb-cccc-dddd-eeeeeeeeeeee',
  GRADE_B: 'aaaa6666-bbbb-cccc-dddd-eeeeeeeeeeee',
};

async function main() {
  console.log('🌱 Seeding E2E / Demo Data...\n');

  // ── 1. Tenant ────────────────────────────────────────
  const tenant = await prisma.tenants.upsert({
    where: { id: ID.TENANT },
    update: {},
    create: {
      id: ID.TENANT,
      name: 'Demo School',
      type: 'school',
      slug: 'demo-school',
      country_code: 'KE',
      status: 'active',
      subscription_tier: 'enterprise',
      subscription_status: 'active',
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
  console.log('  Tenant:', tenant.name);

  // ── 2. Organization and its school profile ───────────
  // One transaction: the database refuses a school organization that commits
  // without exactly one school profile.
  const [org] = await prisma.$transaction([
    prisma.organizations.upsert({
      where: { id: ID.ORGANIZATION },
      update: {},
      create: {
        id: ID.ORGANIZATION,
        tenant_id: ID.TENANT,
        name: 'Demo Main Campus',
        type: 'school',
        code: 'DEMO',
        created_at: new Date(),
        updated_at: new Date(),
      },
    }),
    // Keyed on the organization: supabase/seed.sql may already have made
    // this school profile under another id.
    prisma.schools.upsert({
      where: { organization_id: ID.ORGANIZATION },
      update: {},
      create: {
        tenant_id: ID.TENANT,
        organization_id: ID.ORGANIZATION,
        name: 'Demo Main Campus',
        code: 'DEMO',
      },
    }),
  ]);
  console.log('  Organization:', org.name);

  // ── 3. User Profiles (public_users) ──────────────────
  const adminUser = await prisma.public_users.upsert({
    where: { id: ID.ADMIN_USER },
    update: {},
    create: {
      id: ID.ADMIN_USER,
      tenant_id: ID.TENANT,
      email: 'admin@demo-school.test',
      first_name: 'Demo',
      last_name: 'Admin',
      status: 'active',
    },
  });
  console.log('  Admin user:', adminUser.email);

  const teacherUser = await prisma.public_users.upsert({
    where: { id: ID.TEACHER_USER },
    update: {},
    create: {
      id: ID.TEACHER_USER,
      tenant_id: ID.TENANT,
      email: 'teacher@demo-school.test',
      first_name: 'Jane',
      last_name: 'Mwangi',
      status: 'active',
    },
  });
  console.log('  Teacher user:', teacherUser.email);

  const parentUser = await prisma.public_users.upsert({
    where: { id: ID.PARENT_USER },
    update: {},
    create: {
      id: ID.PARENT_USER,
      tenant_id: ID.TENANT,
      email: 'parent@demo-school.test',
      first_name: 'John',
      last_name: 'Ochieng',
      status: 'active',
    },
  });
  console.log('  Parent user:', parentUser.email);

  // ── 4. Academic Year ─────────────────────────────────
  // One current year per tenant: supabase/seed.sql may already hold one.
  await prisma.academic_years.updateMany({
    where: {
      tenant_id: ID.TENANT,
      is_current: true,
      id: { not: ID.ACADEMIC_YEAR },
    },
    data: { is_current: false },
  });
  const academicYear = await prisma.academic_years.upsert({
    where: { id: ID.ACADEMIC_YEAR },
    update: {},
    create: {
      id: ID.ACADEMIC_YEAR,
      tenant_id: ID.TENANT,
      name: '2025-2026',
      start_date: new Date('2025-09-01'),
      end_date: new Date('2026-06-30'),
      is_current: true,
      status: 'active',
    },
  });
  console.log('  Academic year:', academicYear.name);

  // ── 5. Term ──────────────────────────────────────────
  const term = await prisma.terms.upsert({
    where: { id: ID.TERM },
    update: {},
    create: {
      id: ID.TERM,
      tenant_id: ID.TENANT,
      academic_year_id: ID.ACADEMIC_YEAR,
      name: 'Term 1',
      number: 1,
      start_date: new Date('2025-09-01'),
      end_date: new Date('2025-12-15'),
      is_current: true,
    },
  });
  console.log('  Term:', term.name);

  // ── 6. Grade Level ───────────────────────────────────
  const gradeLevel = await prisma.grade_levels.upsert({
    where: { id: ID.GRADE_LEVEL },
    update: {},
    create: {
      id: ID.GRADE_LEVEL,
      tenant_id: ID.TENANT,
      organization_id: ID.ORGANIZATION,
      name: 'Grade 5',
      code: 'G5',
      level: 5,
      education_level: 'primary',
      is_active: true,
    },
  });
  console.log('  Grade level:', gradeLevel.name);

  // ── 7. Class ─────────────────────────────────────────
  const cls = await prisma.classes.upsert({
    where: { id: ID.CLASS },
    update: {},
    create: {
      id: ID.CLASS,
      tenant_id: ID.TENANT,
      organization_id: ID.ORGANIZATION,
      academic_year_id: ID.ACADEMIC_YEAR,
      grade_level_id: ID.GRADE_LEVEL,
      name: 'Grade 5 Blue',
      code: 'G5-B',
      capacity: 40,
      is_active: true,
    },
  });
  console.log('  Class:', cls.name);

  // ── 8. Class Section ─────────────────────────────────
  const classSection = await prisma.class_sections.upsert({
    where: { id: ID.CLASS_SECTION },
    update: {},
    create: {
      id: ID.CLASS_SECTION,
      tenant_id: ID.TENANT,
      name: 'Grade 5 Blue - Section A',
      code: 'G5-B-A',
      academic_year_id: ID.ACADEMIC_YEAR,
      grade_level_id: ID.GRADE_LEVEL,
      class_id: ID.CLASS,
      capacity: 40,
      is_active: true,
    },
  });
  console.log('  Class section:', classSection.name);

  // ── 9. Subject ───────────────────────────────────────
  const subject = await prisma.subjects.upsert({
    where: {
      tenant_id_code: {
        tenant_id: ID.TENANT,
        code: 'MATH101',
      },
    },
    update: {},
    create: {
      id: ID.SUBJECT,
      tenant_id: ID.TENANT,
      name: 'Mathematics',
      code: 'MATH101',
      category: 'core',
      is_active: true,
    },
  });
  console.log('  Subject:', subject.name);

  // ── 10. Students ─────────────────────────────────────
  const studentA = await prisma.students.upsert({
    where: {
      tenant_id_admission_number: {
        tenant_id: ID.TENANT,
        admission_number: 'DEMO-STU-001',
      },
    },
    update: {},
    create: {
      id: ID.STUDENT_A,
      tenant_id: ID.TENANT,
      organization_id: ID.ORGANIZATION,
      admission_number: 'DEMO-STU-001',
      first_name: 'Amara',
      last_name: 'Okafor',
      gender: 'female',
      date_of_birth: new Date('2014-03-15'),
      enrollment_date: new Date('2025-09-01'),
      current_status: 'active',
    },
  });
  console.log('  Student A:', studentA.first_name, studentA.last_name);

  const studentB = await prisma.students.upsert({
    where: {
      tenant_id_admission_number: {
        tenant_id: ID.TENANT,
        admission_number: 'DEMO-STU-002',
      },
    },
    update: {},
    create: {
      id: ID.STUDENT_B,
      tenant_id: ID.TENANT,
      organization_id: ID.ORGANIZATION,
      admission_number: 'DEMO-STU-002',
      first_name: 'Kwame',
      last_name: 'Mensah',
      gender: 'male',
      date_of_birth: new Date('2014-07-22'),
      enrollment_date: new Date('2025-09-01'),
      current_status: 'active',
    },
  });
  console.log('  Student B:', studentB.first_name, studentB.last_name);

  // ── 11. Student Enrollments ──────────────────────────
  const enrollmentA = await prisma.student_enrollments.upsert({
    where: { id: ID.ENROLLMENT_A },
    update: {},
    create: {
      id: ID.ENROLLMENT_A,
      tenant_id: ID.TENANT,
      student_id: ID.STUDENT_A,
      academic_year_id: ID.ACADEMIC_YEAR,
      grade_level_id: ID.GRADE_LEVEL,
      class_section_id: ID.CLASS_SECTION,
      status: 'enrolled',
      enrollment_date: new Date('2025-09-01'),
    },
  });
  console.log('  Enrollment A:', enrollmentA.id);

  const enrollmentB = await prisma.student_enrollments.upsert({
    where: { id: ID.ENROLLMENT_B },
    update: {},
    create: {
      id: ID.ENROLLMENT_B,
      tenant_id: ID.TENANT,
      student_id: ID.STUDENT_B,
      academic_year_id: ID.ACADEMIC_YEAR,
      grade_level_id: ID.GRADE_LEVEL,
      class_section_id: ID.CLASS_SECTION,
      status: 'enrolled',
      enrollment_date: new Date('2025-09-01'),
    },
  });
  console.log('  Enrollment B:', enrollmentB.id);

  // ── 12. Assessment ───────────────────────────────────
  const assessment = await prisma.assessments.upsert({
    where: { id: ID.ASSESSMENT },
    update: {},
    create: {
      id: ID.ASSESSMENT,
      tenant_id: ID.TENANT,
      term_id: ID.TERM,
      subject_id: ID.SUBJECT,
      class_section_id: ID.CLASS,
      name: 'Mid-Term Math Exam',
      type: 'exam',
      weight: 40,
      max_marks: 100,
      max_marks_exact: 100,
      is_published: true,
      status: 'published',
    },
  });
  console.log('  Assessment:', assessment.name);

  // ── 13. Attendance Records ───────────────────────────
  const attendanceA = await prisma.attendance.upsert({
    where: { id: ID.ATTENDANCE_A },
    update: {},
    create: {
      id: ID.ATTENDANCE_A,
      tenant_id: ID.TENANT,
      student_id: ID.STUDENT_A,
      class_id: ID.CLASS,
      date: new Date('2025-10-01'),
      status: 'present',
      notes: 'On time',
    },
  });
  console.log('  Attendance A:', attendanceA.id);

  const attendanceB = await prisma.attendance.upsert({
    where: { id: ID.ATTENDANCE_B },
    update: {},
    create: {
      id: ID.ATTENDANCE_B,
      tenant_id: ID.TENANT,
      student_id: ID.STUDENT_B,
      class_id: ID.CLASS,
      date: new Date('2025-10-01'),
      status: 'absent',
      notes: 'Sick leave',
    },
  });
  console.log('  Attendance B:', attendanceB.id);

  // ── 14. Grades ───────────────────────────────────────
  const gradeA = await prisma.grades.upsert({
    where: { id: ID.GRADE_A },
    update: {},
    create: {
      id: ID.GRADE_A,
      tenant_id: ID.TENANT,
      student_id: ID.STUDENT_A,
      subject_id: ID.SUBJECT,
      assessment_id: ID.ASSESSMENT,
      class_section_id: ID.CLASS_SECTION,
      term_id: ID.TERM,
      marks_obtained: 85,
      max_marks: 100,
      letter_grade: 'A',
      points: 12,
      remarks: 'Excellent performance',
      entered_by: ID.TEACHER_USER,
    },
  });
  console.log('  Grade A:', gradeA.id, '(85/100)');

  const gradeB = await prisma.grades.upsert({
    where: { id: ID.GRADE_B },
    update: {},
    create: {
      id: ID.GRADE_B,
      tenant_id: ID.TENANT,
      student_id: ID.STUDENT_B,
      subject_id: ID.SUBJECT,
      assessment_id: ID.ASSESSMENT,
      class_section_id: ID.CLASS_SECTION,
      term_id: ID.TERM,
      marks_obtained: 62,
      max_marks: 100,
      letter_grade: 'B',
      points: 8,
      remarks: 'Good effort',
      entered_by: ID.TEACHER_USER,
    },
  });
  console.log('  Grade B:', gradeB.id, '(62/100)');

  // ── 15. Invoice ──────────────────────────────────────
  const invoice = await prisma.invoices.upsert({
    where: { id: ID.INVOICE },
    update: {},
    create: {
      id: ID.INVOICE,
      tenant_id: ID.TENANT,
      invoice_number: 'INV-DEMO-001',
      student_id: ID.STUDENT_A,
      academic_year_id: ID.ACADEMIC_YEAR,
      term_id: ID.TERM,
      issue_date: new Date('2025-09-01'),
      due_date: new Date('2025-10-01'),
      subtotal: 50000,
      total_amount: 50000,
      amount_paid: 25000,
      status: 'partial',
      created_by: ID.ADMIN_USER,
      currency: 'KES',
    },
  });
  console.log('  Invoice:', invoice.invoice_number, '(KES 50,000)');

  // ── 16. Payment ──────────────────────────────────────
  const payment = await prisma.payments.upsert({
    where: { id: ID.PAYMENT },
    update: {},
    create: {
      id: ID.PAYMENT,
      tenant_id: ID.TENANT,
      receipt_number: 'RCT-DEMO-001',
      student_id: ID.STUDENT_A,
      invoice_id: ID.INVOICE,
      amount: 25000,
      payment_method: 'mpesa',
      payment_reference: 'MPESA-DEMO-REF-001',
      phone_number: '+254712345678',
      payment_date: new Date('2025-09-15'),
      processed_by: ID.ADMIN_USER,
      status: 'completed',
      currency: 'KES',
    },
  });
  console.log('  Payment:', payment.receipt_number, '(KES 25,000 via M-Pesa)');

  console.log('\nSeed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
