/**
 * Feature 96 FR-016: what a reader adds to its own legacy query. The caller
 * keeps its legacy predicate (minus `superseded`) and adds `placed`;
 * `unplaced` are live members no section can be named for.
 */
import {
  liveLearnerIds,
  loadMembershipFacts,
  type FactsQuery,
  type PlacedMembership,
} from './membership-facts.helper';
import { hasMembershipStore, type MembershipReader } from './membership-store';

export async function membershipRoster(
  db: MembershipReader,
  q: FactsQuery,
  wanted: (membership: PlacedMembership) => boolean,
) {
  const facts = await loadMembershipFacts(db, q);
  const candidates = facts.placed.filter(wanted);
  const live = await liveLearnerIds(
    db,
    q,
    [...candidates, ...facts.unplaced].map((m) => m.learnerId),
  );
  return {
    superseded: facts.superseded,
    withdrawn: facts.withdrawn,
    placed: candidates.filter((m) => live.has(m.learnerId)),
    unplaced: facts.unplaced.filter((m) => live.has(m.learnerId)),
  };
}

/** The school a class of this tenant belongs to; null when there is none. */
export async function schoolOfClass(
  db: MembershipReader,
  tenantId: string,
  classId: string,
): Promise<string | null> {
  if (!hasMembershipStore(db)) return null;
  const row = await db.classes.findFirst({
    where: { id: classId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  return row?.organization_id ?? null;
}
