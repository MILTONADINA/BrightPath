import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const TARGET_ID = 'e333ac13-e689-4c4b-a537-065170aa6e38';

async function main() {
  console.log('--- VERIFYING ADMIN DATA (PRISMA) ---');

  const profiles =
    await prisma.$queryRaw`SELECT * FROM "public"."profiles" WHERE "id" = ${TARGET_ID}::uuid`;
  console.log('Profiles:', profiles);

  const roles =
    await prisma.$queryRaw`SELECT * FROM "public"."user_roles" WHERE "user_id" = ${TARGET_ID}::uuid`;
  console.log('User Roles:', roles);

  const orgUsers =
    await prisma.$queryRaw`SELECT * FROM "public"."org_users" WHERE "user_id" = ${TARGET_ID}::uuid`;
  console.log('Org Users:', orgUsers);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
