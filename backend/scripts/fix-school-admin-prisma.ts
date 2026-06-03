import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const TARGET_EMAIL = 'admin@test.schoolhub';
const TARGET_ID = 'e333ac13-e689-4c4b-a537-065170aa6e38';
const TEST_TENANT_ID = '11111111-1111-1111-1111-111111111111';
const TEST_SCHOOL_ID = '22222222-2222-2222-2222-222222222222';

async function main() {
  console.log('--- STARTING PRISMA RAW SQL REPAIR ---');

  // 1. Profiles
  console.log('Upserting Profile...');
  try {
    const res = await prisma.$executeRaw`
      INSERT INTO "public"."profiles" ("id", "tenant_id", "school_id", "full_name", "email", "status", "onboarding_complete", "created_at", "updated_at")
      VALUES (${TARGET_ID}::uuid, ${TEST_TENANT_ID}::uuid, ${TEST_SCHOOL_ID}::uuid, 'Test Admin', ${TARGET_EMAIL}, 'active', true, NOW(), NOW())
      ON CONFLICT ("id") DO UPDATE SET 
        "full_name" = EXCLUDED."full_name",
        "onboarding_complete" = true,
        "updated_at" = NOW();
    `;
    console.log('✓ Profile Fixed. Rows affected:', res);
  } catch (e) {
    console.error('Error fixing profile:', e);
  }

  // 2. User Roles
  console.log('Upserting User Role...');
  try {
    const res = await prisma.$executeRaw`
      INSERT INTO "public"."user_roles" ("user_id", "tenant_id", "school_id", "role", "created_at", "updated_at")
      VALUES (${TARGET_ID}::uuid, ${TEST_TENANT_ID}::uuid, ${TEST_SCHOOL_ID}::uuid, 'school_admin', NOW(), NOW())
      ON CONFLICT ("user_id", "tenant_id", "school_id", "role") DO UPDATE SET "updated_at" = NOW();
    `;
    console.log('✓ User Role Fixed. Rows affected:', res);
  } catch (e) {
    console.error('Error fixing user role:', e);
  }

  // 3. Org Users
  console.log('Upserting Org User...');
  try {
    // Implementing try/catch for "id" column requirement or composite key
    const res = await prisma.$executeRaw`
      INSERT INTO "public"."org_users" ("user_id", "organization_id", "status", "created_at")
      VALUES (${TARGET_ID}::uuid, ${TEST_SCHOOL_ID}::uuid, 'active', NOW())
      ON CONFLICT ("user_id", "organization_id") DO UPDATE SET "status" = 'active';
    `;
    console.log('✓ Org User Fixed. Rows affected:', res);
  } catch (e) {
    console.error('Error fixing org user (Attempt 1 - No ID):', e);
    // Fallback: Try with ID if needed
    try {
      const res = await prisma.$executeRaw`
        INSERT INTO "public"."org_users" ("id", "user_id", "organization_id", "status", "created_at")
        VALUES (gen_random_uuid(), ${TARGET_ID}::uuid, ${TEST_SCHOOL_ID}::uuid, 'active', NOW())
        ON CONFLICT ("user_id", "organization_id") DO UPDATE SET "status" = 'active';
        `;
      console.log(
        '✓ Org User Fixed (Attempt 2 - With ID). Rows affected:',
        res,
      );
    } catch (e2) {
      console.error('Error fixing org user (Attempt 2):', e2);
    }
  }

  // 4. Onboarding State
  console.log('Upserting Onboarding State...');
  try {
    const res = await prisma.$executeRaw`
      INSERT INTO "public"."onboarding_state" ("user_id", "tenant_id", "persona", "current_step", "completed_at", "created_at")
      VALUES (${TARGET_ID}::uuid, ${TEST_TENANT_ID}::uuid, 'school_admin', 12, NOW(), NOW())
      ON CONFLICT ("user_id", "persona") DO UPDATE SET 
        "completed_at" = NOW(),
        "current_step" = 12;
    `;
    console.log('✓ Onboarding State Fixed. Rows affected:', res);
  } catch (e) {
    console.error('Error fixing onboarding state:', e);
  }

  console.log('--- REPAIR COMPLETE ---');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
