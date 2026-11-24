import { Prisma } from '@prisma/client';
import { PayloadTooLargeException } from '@nestjs/common';
import {
  identityRelationshipsEnabled,
  LIVE_SET_MAX_ROWS,
  resolvePrincipalParties,
  type RelationshipParty,
} from './learner-relationship-live-set.helper';
import {
  partyMayProject,
  PURPOSE_PROJECTIONS,
  RELATIONSHIP_PURPOSES,
  type RelationshipFacts,
  type RelationshipPartyType,
  type RelationshipProjection,
  type RelationshipPurpose,
  type RelationshipState,
} from './learner-relationship.rules';

/**
 * Feature 21 (FR-012, FR-017, FR-018, FR-022, US-21.8, US-21.10): narrow the
 * learner set of ONE guardian-derived disclosure path to the learners whose
 * live relationship purpose may project that path's projection.
 *
 * - Flag identity.relationships OFF (default): the candidate list is returned
 *   unchanged, so every legacy student_guardians path behaves exactly as it
 *   did before.
 * - Flag ON: only learners for which some party of the signed-in principal
 *   holds a LIVE relationship whose purpose owns `projection`
 *   (PURPOSE_PROJECTIONS, decided by partyMayProject) survive. The function
 *   may only REMOVE learners; it never adds one that the legacy path did not
 *   already admit. An emergency contact holds only incident_contact_minimum,
 *   so it is denied every learner_summary path (FR-017); payer and sponsor
 *   purposes project neither learner_summary nor pickup_release.
 *
 * Every read carries tenant_id AND organization_id predicates, and every row
 * is re-checked in memory, so a widened query can never widen the answer.
 * Nothing is cached: a revocation is observed by the next request.
 */

/** Projection every guardian-derived learner disclosure path requires. */
export const GUARDIAN_PATH_PROJECTION: RelationshipProjection =
  'learner_summary';
/** Projection the pickup / handover release check requires (FR-022). */
export const PICKUP_PATH_PROJECTION: RelationshipProjection = 'pickup_release';
/**
 * Projection a payer read requires (FR-021, US-21.9, P3 matrix P-02): a payer
 * purpose owns delegated obligations and nothing else, so a guardian or
 * sponsor relationship never satisfies a payer read.
 */
export const PAYER_PATH_PROJECTION: RelationshipProjection =
  'delegated_obligations';

type NarrowingReader = Pick<
  Prisma.TransactionClient,
  'learner_relationships' | 'guardians' | 'organizations'
>;

type Env = Readonly<Record<string, string | undefined>>;

export interface PathNarrowingOptions {
  env?: Env;
  at?: Date;
}

/** Leaf schools of one tenant enumerated when the path carries no list. */
const MAX_TENANT_ORGANIZATIONS = 500;
/** Candidate learners one path may narrow in a single request. */
export const PATH_NARROWING_MAX_CANDIDATES = 1000;

/** The purposes that own `projection`; communication owns nothing here. */
export function purposesProjecting(
  projection: RelationshipProjection,
): RelationshipPurpose[] {
  return RELATIONSHIP_PURPOSES.filter((p) =>
    PURPOSE_PROJECTIONS[p].includes(projection),
  );
}

/**
 * The explicit school predicate. A path that already resolved its accepted
 * leaf schools passes them; a self-access path (parent reading a child) passes
 * undefined and the tenant's own organizations are read with a tenant
 * predicate. An empty explicit list stays empty (deny).
 */
async function pathOrganizationIds(
  reader: Pick<Prisma.TransactionClient, 'organizations'>,
  tenantId: string,
  organizationIds: readonly string[] | undefined,
): Promise<string[]> {
  if (organizationIds) return [...new Set(organizationIds)];
  const rows = await reader.organizations.findMany({
    where: { tenant_id: tenantId },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: MAX_TENANT_ORGANIZATIONS,
  });
  return rows.map((r) => r.id);
}

async function liveFactsFor(
  reader: Pick<Prisma.TransactionClient, 'learner_relationships'>,
  tenantId: string,
  orgs: readonly string[],
  parties: readonly RelationshipParty[],
  learnerIds: readonly string[],
  purposes: readonly RelationshipPurpose[],
  at: Date,
): Promise<RelationshipFacts[]> {
  const rows = await reader.learner_relationships.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: [...orgs] },
      learner_id: { in: [...learnerIds] },
      purpose: { in: [...purposes] },
      state: { in: ['active', 'narrowed'] },
      effective_from: { lte: at },
      AND: [
        { OR: [{ effective_to: null }, { effective_to: { gt: at } }] },
        {
          OR: parties.map((p) => ({
            party_type: p.party_type,
            party_id: p.party_id,
          })),
        },
      ],
    },
    select: {
      tenant_id: true,
      organization_id: true,
      learner_id: true,
      party_type: true,
      party_id: true,
      purpose: true,
      state: true,
      effective_from: true,
      effective_to: true,
    },
    orderBy: [{ learner_id: 'asc' }, { id: 'asc' }],
    take: LIVE_SET_MAX_ROWS + 1,
  });
  // Fail closed rather than answer from a truncated set.
  if (rows.length > LIVE_SET_MAX_ROWS) {
    throw new PayloadTooLargeException(
      'The learner relationship live set exceeded its ceiling; narrow the request',
    );
  }
  const orgSet = new Set(orgs);
  const known = new Set<string>(RELATIONSHIP_PURPOSES);
  return rows
    .filter(
      (r) =>
        r.tenant_id === tenantId &&
        orgSet.has(r.organization_id) &&
        known.has(r.purpose),
    )
    .map((r) => ({
      learner_id: r.learner_id,
      party_type: r.party_type as RelationshipPartyType,
      party_id: r.party_id,
      purpose: r.purpose as RelationshipPurpose,
      state: r.state as RelationshipState,
      effective_from: r.effective_from,
      effective_to: r.effective_to,
    }));
}

/**
 * Keep, in input order, only the candidate learners the principal may receive
 * `projection` for right now. Flag OFF: the input unchanged (a copy).
 */
export async function narrowLearnersForPath(
  reader: NarrowingReader,
  tenantId: string,
  organizationIds: readonly string[] | undefined,
  principalUserId: string,
  candidateLearnerIds: readonly string[],
  projection: RelationshipProjection,
  options: PathNarrowingOptions = {},
): Promise<string[]> {
  const env = options.env ?? process.env;
  if (!identityRelationshipsEnabled(env)) return [...candidateLearnerIds];
  const candidates = [...new Set(candidateLearnerIds.filter(Boolean))];
  if (!tenantId || !principalUserId || candidates.length === 0) return [];
  if (candidates.length > PATH_NARROWING_MAX_CANDIDATES) {
    throw new PayloadTooLargeException(
      'Too many learners for one relationship check; narrow the request',
    );
  }
  const purposes = purposesProjecting(projection);
  if (purposes.length === 0) return [];
  const at = options.at ?? new Date();
  if (Number.isNaN(at.getTime())) return [];
  const [parties, orgs] = await Promise.all([
    resolvePrincipalParties(reader, tenantId, principalUserId),
    pathOrganizationIds(reader, tenantId, organizationIds),
  ]);
  if (parties.length === 0 || orgs.length === 0) return [];
  const facts = await liveFactsFor(
    reader,
    tenantId,
    orgs,
    parties,
    candidates,
    purposes,
    at,
  );
  const allowed = new Set(
    candidates.filter((learnerId) =>
      parties.some((party) =>
        partyMayProject(facts, party, learnerId, projection, at),
      ),
    ),
  );
  return candidateLearnerIds.filter((id) => allowed.has(id));
}

/**
 * Party-keyed form for paths that identify the recipient by a guardian record
 * rather than a signed-in principal (e.g. an emailed report card to a guardian
 * address on file). Flag OFF: true. Flag ON: some given party holds a live
 * relationship whose purpose owns `projection` for the learner.
 */
export async function partiesMayProjectLearner(
  reader: Pick<
    Prisma.TransactionClient,
    'learner_relationships' | 'organizations'
  >,
  tenantId: string,
  organizationIds: readonly string[] | undefined,
  parties: readonly RelationshipParty[],
  learnerId: string,
  projection: RelationshipProjection,
  options: PathNarrowingOptions = {},
): Promise<boolean> {
  const env = options.env ?? process.env;
  if (!identityRelationshipsEnabled(env)) return true;
  const usable = parties.filter((p) => !!p.party_id);
  if (!tenantId || !learnerId || usable.length === 0) return false;
  const purposes = purposesProjecting(projection);
  const at = options.at ?? new Date();
  if (purposes.length === 0 || Number.isNaN(at.getTime())) return false;
  const orgs = await pathOrganizationIds(reader, tenantId, organizationIds);
  if (orgs.length === 0) return false;
  const facts = await liveFactsFor(
    reader,
    tenantId,
    orgs,
    usable,
    [learnerId],
    purposes,
    at,
  );
  return usable.some((party) =>
    partyMayProject(facts, party, learnerId, projection, at),
  );
}

/**
 * Single-learner form for guard-style paths. Flag OFF: true (the legacy
 * decision the caller already made stands). Flag ON: the learner survives
 * narrowing for `projection`.
 */
export async function learnerPathAllowed(
  reader: NarrowingReader,
  tenantId: string,
  organizationIds: readonly string[] | undefined,
  principalUserId: string,
  learnerId: string,
  projection: RelationshipProjection,
  options: PathNarrowingOptions = {},
): Promise<boolean> {
  const env = options.env ?? process.env;
  if (!identityRelationshipsEnabled(env)) return true;
  if (!learnerId) return false;
  const kept = await narrowLearnersForPath(
    reader,
    tenantId,
    organizationIds,
    principalUserId,
    [learnerId],
    projection,
    { ...options, env },
  );
  return kept.length === 1;
}

/**
 * Recipient-side form (fan-out and directory paths): from guardian user ids
 * keyed to the learner each one is linked through, keep only the pairs whose
 * guardian user may receive `projection` for that learner. Flag OFF: the
 * input unchanged.
 */
export async function narrowGuardianRecipientPairs<
  T extends { userId: string; learnerId: string },
>(
  reader: NarrowingReader,
  tenantId: string,
  organizationIds: readonly string[] | undefined,
  pairs: readonly T[],
  projection: RelationshipProjection,
  options: PathNarrowingOptions = {},
): Promise<T[]> {
  const env = options.env ?? process.env;
  if (!identityRelationshipsEnabled(env)) return [...pairs];
  const byUser = new Map<string, string[]>();
  for (const p of pairs) {
    if (!p.userId || !p.learnerId) continue;
    const list = byUser.get(p.userId) ?? [];
    list.push(p.learnerId);
    byUser.set(p.userId, list);
  }
  const allowed = new Set<string>();
  for (const [userId, learners] of byUser) {
    const kept = await narrowLearnersForPath(
      reader,
      tenantId,
      organizationIds,
      userId,
      learners,
      projection,
      { ...options, env },
    );
    for (const l of kept) allowed.add(`${userId}:${l}`);
  }
  return pairs.filter((p) => allowed.has(`${p.userId}:${p.learnerId}`));
}

/**
 * Raw-SQL form for directory/recipient queries that cannot post-filter
 * without breaking their LIMIT. Flag OFF: an empty fragment (no change).
 * Flag ON: `AND EXISTS (...)` requiring a live relationship whose purpose
 * owns `projection` for the learner in `learnerColumn`, inside the tenant and
 * the learner's own school (`organizationColumn`), held by the user in
 * `userIdSql` either as the principal or through one of that user's guardian
 * records in the tenant (the same party set resolvePrincipalParties uses).
 */
export function liveRelationshipExistsSql(
  tenantId: string,
  learnerColumn: Prisma.Sql,
  organizationColumn: Prisma.Sql,
  userIdSql: Prisma.Sql,
  projection: RelationshipProjection,
  options: PathNarrowingOptions = {},
): Prisma.Sql {
  const env = options.env ?? process.env;
  if (!identityRelationshipsEnabled(env)) return Prisma.empty;
  const purposes = purposesProjecting(projection);
  const at = options.at ?? new Date();
  if (purposes.length === 0 || Number.isNaN(at.getTime())) {
    return Prisma.sql`AND FALSE`;
  }
  return Prisma.sql`AND EXISTS (
      SELECT 1
      FROM learner_relationships rel
      WHERE rel.tenant_id = ${tenantId}::uuid
        AND rel.organization_id = ${organizationColumn}
        AND rel.learner_id = ${learnerColumn}
        AND rel.purpose IN (${Prisma.join(purposes)})
        AND rel.state IN ('active', 'narrowed')
        AND rel.effective_from <= ${at}::timestamptz
        AND (rel.effective_to IS NULL OR rel.effective_to > ${at}::timestamptz)
        AND (
          (rel.party_type = 'principal' AND rel.party_id = ${userIdSql})
          OR (
            rel.party_type = 'guardian'
            AND rel.party_id IN (
              SELECT party_guardian.id
              FROM guardians party_guardian
              WHERE party_guardian.tenant_id = ${tenantId}::uuid
                AND party_guardian.user_id = ${userIdSql}
            )
          )
        )
    )`;
}
