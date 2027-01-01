import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { SchoolLeaveActor } from './school-leave-live.helper';

type Db = Prisma.TransactionClient | PrismaService;

export function schoolOf(actor: SchoolLeaveActor) {
  return {
    tenant_id: actor.tenantId,
    organization_id: actor.actingSchoolId,
  };
}

export function latestVersion(db: Db, actor: SchoolLeaveActor) {
  return db.leave_policy_versions.findFirst({
    where: schoolOf(actor),
    orderBy: { version: 'desc' },
  });
}

/** Drafts since the last publication, newest first: all their drafters. */
export function openDrafts(
  db: Db,
  where: { tenant_id: string; organization_id: string },
  latest: { draft_revision: number | null } | null,
) {
  return db.leave_policy_drafts.findMany({
    where: { ...where, revision: { gt: latest?.draft_revision ?? 0 } },
    orderBy: { revision: 'desc' },
    take: 100,
  });
}

export async function lockPolicy(
  tx: Prisma.TransactionClient,
  actor: SchoolLeaveActor,
) {
  const key = `leave-policy:${actor.tenantId}:${actor.actingSchoolId}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
}
