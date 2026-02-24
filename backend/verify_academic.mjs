import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url:
        process.env.DATABASE_URL ||
        'postgresql://postgres.goyccjlekcczyyjipcqx:myltonnE%409906.%2C@aws-0-us-west-2.pooler.supabase.com:5432/postgres',
    },
  },
});

async function run() {
  try {
    console.log('Connecting...');
    await prisma.$connect();

    // 1. Get User/Tenant from previous steps
    const email = 'admin_new@brightpath.com';
    const user = await prisma.profiles.findFirst({ where: { email } });
    if (!user) throw new Error('User not found');
    const tenantId = user.tenant_id;
    const orgId = user.school_id; // Using school_id as organization_id since we fixed it
    console.log(`Tenant: ${tenantId}, Org: ${orgId}`);

    if (!orgId) throw new Error('Organization ID missing on user profile');

    // 2. Academic Year
    console.log('--- Academic Year ---');
    let year = await prisma.academic_years.findFirst({
      where: { tenant_id: tenantId, is_current: true },
    });
    if (!year) {
      console.log('Creating Academic Year 2026...');
      year = await prisma.academic_years.create({
        data: {
          tenant_id: tenantId,
          name: '2026',
          start_date: new Date('2026-01-01'),
          end_date: new Date('2026-12-31'),
          is_current: true,
          status: 'active',
        },
      });
    }
    console.log('Academic Year:', year.id);

    // 3. Terms
    console.log('--- Term ---');
    let term = await prisma.terms.findFirst({
      where: { academic_year_id: year.id, number: 1 },
    });
    if (!term) {
      console.log('Creating Term 1...');
      term = await prisma.terms.create({
        data: {
          tenant_id: tenantId,
          academic_year_id: year.id,
          name: 'Term 1',
          number: 1,
          start_date: new Date('2026-01-01'),
          end_date: new Date('2026-04-01'),
          is_current: true,
        },
      });
    }
    console.log('Term:', term.id);

    // 4. Subjects
    console.log('--- Subject ---');
    let subject = await prisma.subjects.findFirst({
      where: { tenant_id: tenantId, code: 'MATH' },
    });
    if (!subject) {
      console.log('Creating Mathematics...');
      subject = await prisma.subjects.create({
        data: {
          tenant_id: tenantId,
          name: 'Mathematics',
          code: 'MATH',
          category: 'Core',
        },
      });
    }
    console.log('Subject:', subject.id);

    // 5. Classes
    console.log('--- Class ---');
    // Need grade level first?
    // Check if grade_level_id is required in classes. Yes (from schema reading).
    let grade = await prisma.grade_levels.findFirst({
      where: { tenant_id: tenantId },
    });
    if (!grade) {
      console.log('Creating Grade Level Form 1...');
      grade = await prisma.grade_levels.create({
        data: {
          tenant_id: tenantId,
          name: 'Form 1',
          level: 1,
        },
      });
    }
    console.log('Grade Level:', grade.id);

    let cls = await prisma.classes.findFirst({
      where: { tenant_id: tenantId, name: 'Form 1A' },
    });
    if (!cls) {
      console.log('Creating Class Form 1A...');
      cls = await prisma.classes.create({
        data: {
          tenant_id: tenantId,
          organization_id: orgId,
          academic_year_id: year.id,
          grade_level_id: grade.id,
          name: 'Form 1A',
          code: 'F1A',
          capacity: 40,
        },
      });
    }
    console.log('Class:', cls.id);

    console.log('VERIFICATION SUCCESSFUL: Academic Structure Created/Found');
  } catch (e) {
    console.error('VERIFICATION FAILED:', e);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

run();
