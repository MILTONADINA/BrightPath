import type { Prisma } from '@prisma/client';
import { heldForLearner } from '../identity/guardian-hold-recipient.helper';

type Reader = Pick<Prisma.TransactionClient, 'student_guardians' | '$queryRaw'>;

/** Feature 83 FR-020: more links than this on one page are not read as consent. */
const LINKS_PER_LEARNER = 10;

export interface GuardianLink {
  studentId: string;
  userId: string;
}

/**
 * The guardian accounts whose consent counts now: a stored link of that learner
 * whose person no guardian case bars (held, disputed or ended).
 */
export async function liveGuardianLinks(
  db: Reader,
  tenantId: string,
  studentIds: string[],
): Promise<GuardianLink[]> {
  const rows = await db.student_guardians.findMany({
    where: {
      tenant_id: tenantId,
      student_id: { in: studentIds },
      guardians: { tenant_id: tenantId, user_id: { not: null } },
    },
    select: {
      student_id: true,
      guardian_id: true,
      guardians: { select: { user_id: true } },
    },
    orderBy: { id: 'asc' },
    take: studentIds.length * LINKS_PER_LEARNER,
  });
  const live: GuardianLink[] = [];
  for (const row of rows) {
    const userId = row.guardians.user_id;
    if (!userId) continue;
    const barred = await heldForLearner(db, tenantId, row.student_id, {
      guardianId: row.guardian_id,
      userId,
    });
    if (!barred) live.push({ studentId: row.student_id, userId });
  }
  return live;
}
