import type { Prisma } from '@prisma/client';
import { identityRelationshipsEnabled } from '../identity/learner-relationship-live-set.helper';

/**
 * features/feature-09 FR-015 (PROVISIONAL, b0101 ruling 1): a recipient link may
 * name only a guardian with a live, undisputed link to that learner. The link is
 * the student_guardians row. A disputed guardian relationship refuses, relationship
 * records that are all ended refuse, and while identity.relationships is on a
 * live record is required too.
 */
type Reader = Pick<
  Prisma.TransactionClient,
  'student_guardians' | 'learner_relationships'
>;

/** A learner has a handful of guardians; the bound keeps each read finite. */
export const GUARDIAN_LIMIT = 100;
const LIVE = ['active', 'narrowed'];

export async function linkableGuardians(
  db: Reader,
  tenantId: string,
  learnerId: string,
  at: Date = new Date(),
): Promise<Set<string>> {
  if (!tenantId || !learnerId) return new Set();
  const links = await db.student_guardians.findMany({
    where: { tenant_id: tenantId, student_id: learnerId },
    select: { guardian_id: true },
    orderBy: { id: 'asc' },
    take: GUARDIAN_LIMIT,
  });
  const records = await db.learner_relationships.findMany({
    where: {
      tenant_id: tenantId,
      learner_id: learnerId,
      party_type: 'guardian',
      purpose: 'guardian',
    },
    select: {
      party_id: true,
      state: true,
      effective_from: true,
      effective_to: true,
    },
    orderBy: { id: 'asc' },
    take: 500,
  });
  const liveRequired = identityRelationshipsEnabled();
  const allowed = links
    .map((link) => link.guardian_id)
    .filter((guardianId) => {
      const own = records.filter((row) => row.party_id === guardianId);
      if (own.some((row) => row.state === 'disputed')) return false;
      if (own.length === 0) return !liveRequired;
      return own.some(
        (row) =>
          LIVE.includes(row.state) &&
          row.effective_from <= at &&
          (row.effective_to === null || row.effective_to > at),
      );
    });
  return new Set(allowed);
}
