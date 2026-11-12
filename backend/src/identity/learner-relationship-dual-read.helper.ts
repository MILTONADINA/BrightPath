import type { Prisma } from '@prisma/client';
import {
  resolveLiveLearnerSet,
  resolvePrincipalParties,
  type RelationshipParty,
} from './learner-relationship-live-set.helper';
import type { RelationshipPurpose } from './learner-relationship.rules';

/**
 * Feature 21 rollout step 4 (FR-012, FR-018, US-21.8): dual-read comparison of
 * the legacy student_guardians learner set against the live
 * learner_relationships set for one guardian principal.
 *
 * The result is a DIAGNOSTIC, never a grant: it carries opaque learner ids and
 * counts only (no names, contacts or payloads), and no read path may use it to
 * decide access. Access is decided by the legacy path while the flag
 * identity.relationships is off and by resolveLiveLearnerSet when it is on.
 * Quarantined backfill links appear here as legacy-only differences.
 */

export interface LearnerSetComparison {
  /** Marker so a caller cannot mistake this for an access decision. */
  readonly kind: 'diagnostic_not_a_grant';
  readonly legacy_count: number;
  readonly live_count: number;
  readonly matched_count: number;
  /** In the legacy set but not live (revoked, expired, disputed, quarantined). */
  readonly legacy_only: readonly string[];
  /** Live but with no legacy link (established through the new workflow). */
  readonly live_only: readonly string[];
  readonly equal: boolean;
}

/** Pure set difference over opaque ids; input order and duplicates ignored. */
export function compareLearnerSets(
  legacy: readonly string[],
  live: readonly string[],
): LearnerSetComparison {
  const legacySet = new Set(legacy);
  const liveSet = new Set(live);
  const legacyOnly = [...legacySet].filter((id) => !liveSet.has(id)).sort();
  const liveOnly = [...liveSet].filter((id) => !legacySet.has(id)).sort();
  const matched = [...legacySet].filter((id) => liveSet.has(id)).length;
  return Object.freeze({
    kind: 'diagnostic_not_a_grant' as const,
    legacy_count: legacySet.size,
    live_count: liveSet.size,
    matched_count: matched,
    legacy_only: Object.freeze(legacyOnly),
    live_only: Object.freeze(liveOnly),
    equal: legacyOnly.length === 0 && liveOnly.length === 0,
  });
}

type DualReadReader = Pick<
  Prisma.TransactionClient,
  'learner_relationships' | 'student_guardians' | 'guardians'
>;

/** Legacy links a principal holds may never exceed this in one comparison. */
const LEGACY_MAX = 500;

export interface DualReadQuery {
  tenantId: string;
  organizationIds: readonly string[];
  principalUserId: string;
  purpose?: RelationshipPurpose;
  at: Date;
}

/**
 * Legacy learner ids for the principal's guardian records, inside the tenant
 * AND the named leaf schools, excluding soft-deleted learners (the same
 * qualification the legacy parent reads apply).
 */
export async function legacyGuardianLearnerIds(
  reader: Pick<Prisma.TransactionClient, 'student_guardians'>,
  tenantId: string,
  organizationIds: readonly string[],
  parties: readonly RelationshipParty[],
): Promise<string[]> {
  const guardianIds = parties
    .filter((p) => p.party_type === 'guardian')
    .map((p) => p.party_id);
  if (!tenantId || organizationIds.length === 0 || guardianIds.length === 0) {
    return [];
  }
  const links = await reader.student_guardians.findMany({
    where: {
      tenant_id: tenantId,
      guardian_id: { in: guardianIds },
      students: {
        tenant_id: tenantId,
        organization_id: { in: [...organizationIds] },
        deleted_at: null,
      },
    },
    select: { student_id: true },
    orderBy: { student_id: 'asc' },
    take: LEGACY_MAX,
  });
  return [...new Set(links.map((l) => l.student_id))].sort();
}

/** Step 4 comparison for one guardian principal (purpose defaults to guardian). */
export async function dualReadGuardianLearnerSets(
  reader: DualReadReader,
  q: DualReadQuery,
): Promise<LearnerSetComparison> {
  const parties = await resolvePrincipalParties(
    reader,
    q.tenantId,
    q.principalUserId,
  );
  const [legacy, live] = await Promise.all([
    legacyGuardianLearnerIds(reader, q.tenantId, q.organizationIds, parties),
    resolveLiveLearnerSet(reader, {
      tenantId: q.tenantId,
      organizationIds: q.organizationIds,
      parties,
      purpose: q.purpose ?? 'guardian',
      at: q.at,
    }),
  ]);
  return compareLearnerSets(legacy, live);
}
