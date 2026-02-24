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

    // 1. Get User Context
    const email = 'admin_new@brightpath.com';
    const user = await prisma.profiles.findFirst({ where: { email } });
    if (!user) throw new Error('User not found');
    const tenantId = user.tenant_id;
    const orgId = user.school_id;
    console.log(`Tenant: ${tenantId}, Org: ${orgId}`);

    if (!orgId) throw new Error('Organization ID missing on user');

    // 2. Check/Create Student
    const admissionNumber = 'ADM-2026-001';
    let student = await prisma.students.findFirst({
      where: { tenant_id: tenantId, admission_number: admissionNumber },
    });

    if (student) {
      console.log('Student exists:', student.id);
    } else {
      console.log('Creating Student...');
      student = await prisma.students.create({
        data: {
          tenant_id: tenantId,
          organization_id: orgId,
          first_name: 'Test',
          last_name: 'Student',
          admission_number: admissionNumber,
          date_of_birth: new Date('2010-01-01'),
          gender: 'male',
          enrollment_date: new Date(),
          current_status: 'active',
        },
      });
      console.log('Created Student:', student.id);
    }

    console.log('VERIFICATION SUCCESSFUL');
  } catch (e) {
    console.error('VERIFICATION FAILED:', e);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

run();
