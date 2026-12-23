import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { withoutBlockedRecipients } from './message-audience-block.helper';
import { currentRecipients } from './message-audience-revalidate.helper';

/**
 * Read-side scope of a recipient (FR-026 "reveal nothing to a former
 * recipient", FR-028, FR-029 "membership at read time"). The schools are an
 * explicit server-derived list (the caller's school role rows plus the schools of
 * the learners they are a guardian of), never a tenant-wide wildcard.
 */
export async function recipientOrganizationIds(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<string[]> {
  const [roleRows, linked] = await Promise.all([
    prisma.user_roles.findMany({
      where: {
        tenant_id: tenantId,
        user_id: userId,
        organization_id: { not: null },
      },
      select: { organization_id: true },
      distinct: ['organization_id'],
      take: 100,
    }),
    prisma.$queryRaw<Array<{ organization_id: string }>>(Prisma.sql`
      SELECT DISTINCT learner.organization_id
      FROM guardians guardian
      JOIN student_guardians link
        ON link.guardian_id = guardian.id
       AND link.tenant_id = ${tenantId}::uuid
      JOIN students learner
        ON learner.id = link.student_id
       AND learner.tenant_id = ${tenantId}::uuid
       AND learner.deleted_at IS NULL
      WHERE guardian.tenant_id = ${tenantId}::uuid
        AND guardian.user_id = ${userId}::uuid
      LIMIT 100
    `),
  ]);
  return [
    ...new Set([
      ...roleRows.map((row) => row.organization_id as string),
      ...linked.map((row) => row.organization_id),
    ]),
  ];
}

export interface InboxCandidate {
  snapshot: {
    id: string;
    tenant_id: string;
    organization_id: string;
    kind: string;
    sender_user_id: string;
    target_class_id: string | null;
  };
}

/**
 * Keep only rows whose snapshot the caller is STILL entitled to. Each distinct
 * snapshot is revalidated once; a revoked row is dropped silently (no count, no
 * placeholder), so a former recipient learns nothing.
 */
export async function filterCurrentlyEntitled<T extends InboxCandidate>(
  prisma: PrismaService,
  userId: string,
  rows: readonly T[],
): Promise<T[]> {
  const verdicts = new Map<string, boolean>();
  for (const row of rows) {
    if (verdicts.has(row.snapshot.id)) continue;
    const current = await withoutBlockedRecipients(
      prisma,
      row.snapshot,
      await currentRecipients(prisma, row.snapshot, [userId]),
    );
    verdicts.set(row.snapshot.id, current.has(userId));
  }
  return rows.filter((row) => verdicts.get(row.snapshot.id) === true);
}
