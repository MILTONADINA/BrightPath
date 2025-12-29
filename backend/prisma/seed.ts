/* eslint-disable no-console */
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';

const prisma = new PrismaClient();

// CONSTANTS matching scripts/create-test-users.ts
// This ensures E2E tests (which use these IDs) can see the Seed Data.
const TEST_TENANT_ID = '11111111-1111-1111-1111-111111111111';
const TEST_ORG_ID = '22222222-2222-2222-2222-222222222222';

async function main() {
  console.log('Seeding E2E Test Data...');

  // 1. Ensure Tenant Exists (Idempotent)
  const tenant = await prisma.tenants.upsert({
    where: { id: TEST_TENANT_ID },
    update: {},
    create: {
      id: TEST_TENANT_ID,
      name: 'BrightPath Test School',
      type: 'school',
      slug: 'test-school-e2e',
      country_code: 'KE',
      status: 'active',
      subscription_tier: 'enterprise',
      subscription_status: 'active',
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
  console.log('Tenant Verified:', tenant.id);

  // 2. Ensure Organization Exists
  const organization = await prisma.organizations.upsert({
    where: { id: TEST_ORG_ID },
    update: {},
    create: {
      id: TEST_ORG_ID,
      tenant_id: tenant.id,
      name: 'BrightPath Main Campus',
      type: 'main_campus', // Verified enum/value
      code: 'MAIN',
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
  console.log('Organization Verified:', organization.id);

  // 3. Academic Year (Upsert to avoid conflict with create-test-users)
  const academicYearId = '88888888-8888-8888-8888-888888888888'; // Matching create-test-users.ts
  await prisma.academic_years.upsert({
    where: { id: academicYearId },
    update: {},
    create: {
      id: academicYearId,
      tenant_id: tenant.id,
      name: '2024-2025',
      start_date: new Date('2024-09-01'),
      end_date: new Date('2025-06-30'),
      status: 'active',
    },
  });

  // 4. Subjects (Ensure Math Exists)
  const mathSubject = await prisma.subjects.upsert({
    where: {
      tenant_id_code: {
        tenant_id: tenant.id,
        code: 'MATH101',
      },
    },
    update: {},
    create: {
      tenant_id: tenant.id,
      name: 'Mathematics',
      code: 'MATH101',
      category: 'core',
      is_active: true,
    },
  });

  // 5. Missing Data for E2E Tests (ACTIVITIES & TRANSPORT)

  // 5a. Students (Bobby Fisher)
  // create-test-users.ts creates 'TEST-STU-001' (Test Student).
  // activities.spec.ts looks for 'Bobby Fisher'.
  await prisma.students.create({
    data: {
      tenant_id: tenant.id,
      organization_id: organization.id,
      first_name: 'Bobby',
      last_name: 'Fisher',
      admission_number: 'ADM-BOBBY-' + randomUUID().substring(0, 4),
      gender: 'male',
      enrollment_date: new Date(),
      date_of_birth: new Date('2010-01-01'),
      current_status: 'active',
    },
  });
  console.log('Student Created: Bobby Fisher');

  // 5b. Transport Routes (Route A - North)
  // Check if exists first to avoid duplicates on re-runs (no unique code constraint usually)
  const existingRoute = await prisma.transport_routes.findFirst({
    where: {
      tenant_id: tenant.id,
      route_name: 'Route A - North',
    },
  });

  if (!existingRoute) {
    await prisma.transport_routes.create({
      data: {
        tenant_id: tenant.id,
        organization_id: organization.id,
        route_name: 'Route A - North',
        driver_name: 'John Doe',
        driver_phone: '+254700000000',
        vehicle_registration: 'KBA 123',
        capacity: 40,
        monthly_fee: 5000,
        is_active: true,
      },
    });
    console.log('Transport Route Created: Route A - North');
  } else {
    console.log('Transport Route already exists.');
  }

  // 5c. Extra Curricular Activities (Chess Club)
  // Schema verified fields: activity_name, activity_type, meeting_schedule, status
  const existingActivity = await prisma.extra_curricular_activities.findFirst({
    where: {
      tenant_id: tenant.id,
      activity_name: 'Chess Club',
    },
  });

  if (!existingActivity) {
    await prisma.extra_curricular_activities.create({
      data: {
        tenant_id: tenant.id,
        organization_id: organization.id,
        activity_name: 'Chess Club',
        activity_type: 'club',
        description: 'Weekly Chess Meetup',
        meeting_schedule: 'Fridays 4PM',
        status: 'active',
      },
    });
    console.log('Activity Created: Chess Club');
  } else {
    console.log('Activity Chess Club already exists.');
  }

  console.log(
    'Seeding Completed Successfully. Data aligns with E2E Test Expectations.',
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
