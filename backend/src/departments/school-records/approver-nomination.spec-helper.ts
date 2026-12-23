/**
 * TEST support for the migrated database: a school administrator who names and
 * withdraws an approver through the real issuing service, so every grant, event,
 * revocation and audit row passes the database's own guards.
 */
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { ApproverGrantsService } from '../../approver-grants/approver-grants.service';
import type { PrismaService } from '../../prisma/prisma.service';
import { W, uuid } from './school-record-world.spec-helper';

const ADMIN = uuid(3001);
const DAY_MS = 86_400_000;
/** Far enough ahead that a loaded machine can issue before it starts. */
const LEAD_MS = 4_000;

/** An administrator of school A, and the people who can be named there. */
export async function seedNominator(prisma: PrismaService, people: string[]) {
  await prisma.$executeRawUnsafe("SET session_replication_role = 'replica'");
  await prisma.public_users.create({
    data: {
      id: ADMIN,
      email: 'admin@example.test',
      first_name: 'Synthetic',
      last_name: 'Administrator',
    },
  });
  for (const id of [ADMIN, ...people]) {
    // The replayed auth schema holds fewer columns than the Prisma model.
    await prisma.$executeRaw(
      Prisma.sql`INSERT INTO auth.users(id) VALUES (${id}::uuid) ON CONFLICT DO NOTHING`,
    );
    await prisma.profiles.upsert({
      where: { id },
      create: { id, tenant_id: W.tenant, status: 'active' },
      update: { status: 'active' },
    });
    await prisma.user_roles.create({
      data: {
        user_id: id,
        tenant_id: W.tenant,
        organization_id: W.schoolA,
        role: 'teacher',
      },
    });
  }
  await prisma.access_grants.create({
    data: {
      tenant_id: W.tenant,
      organization_id: W.schoolA,
      scope_kind: 'SCHOOL',
      principal_id: ADMIN,
      role: 'school_administrator',
      operations: ['BP-GRANT-ISSUE-001'],
      effective_from: new Date(Date.now() - 60_000),
      status: 'ACTIVE',
      granted_by: W.otherUser,
      intent_id: randomUUID(),
      request_digest: 'synthetic',
      grant_key: 'synthetic-administrator',
    },
  });
  await prisma.$executeRawUnsafe("SET session_replication_role = 'origin'");
}

async function databaseMillis(prisma: PrismaService): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ ms: number }>>(
    Prisma.sql`SELECT (extract(epoch from clock_timestamp()) * 1000)::float8 AS ms`,
  );
  return rows[0].ms;
}

/** Names the person for one family at school A, and returns how to withdraw. */
export async function nominate(
  prisma: PrismaService,
  family: string,
  personId: string,
) {
  const service = new ApproverGrantsService(prisma);
  const actor = {
    tenantId: W.tenant,
    principalId: ADMIN,
    mfaVerified: true,
    impersonated: false,
  };
  const start = (await databaseMillis(prisma)) + LEAD_MS;
  const grant = await service.issue(actor, {
    organizationId: W.schoolA,
    family,
    personId,
    intentId: randomUUID(),
    effectiveFrom: new Date(start),
    effectiveTo: new Date(start + DAY_MS),
    reason: 'Synthetic school appointment',
  });
  while ((await databaseMillis(prisma)) <= start) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return {
    withdraw: () =>
      service.revoke(actor, {
        organizationId: W.schoolA,
        family,
        grantId: grant.id,
        intentId: randomUUID(),
        reason: 'Synthetic withdrawal',
      }),
  };
}
