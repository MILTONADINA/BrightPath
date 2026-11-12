import type { Prisma } from '@prisma/client';
import { PayloadTooLargeException } from '@nestjs/common';
import {
  isRelationshipLive,
  RELATIONSHIP_PURPOSES,
  type RelationshipPartyType,
  type RelationshipPurpose,
  type RelationshipState,
} from './learner-relationship.rules';

/**
 * Feature 21 rollout step 5 (FR-012, FR-018, US-21.8): resolve the LIVE
 * learner set for (tenant, organizations, party, purpose, at).
 *
 * Live means: an open, non-disputed state ('active', or 'narrowed' which is an
 * active relationship with a shortened interval), `at` inside the half-open
 * effective interval, inside the tenant AND one of the named leaf schools.
 * Disputed, superseded and revoked rows never count, so a revocation, expiry
 * or dispute is observed by the next request on every path that calls this.
 *
 * The switch is the server-side flag `identity.relationships`, default OFF.
 * It is read only from the server's deployment configuration; no role, header,
 * request body, token claim or client flag is an input to it. While it is off
 * callers keep the legacy student_guardians path unchanged.
 */

export const IDENTITY_RELATIONSHIPS_FLAG = 'identity.relationships';
/** Deployment configuration key for the flag (server environment only). */
export const IDENTITY_RELATIONSHIPS_FLAG_ENV = 'BP_FLAG_IDENTITY_RELATIONSHIPS';

/**
 * Exactly the value `on` enables the flag; anything else (missing, empty,
 * `true`, `1`, mixed case) is OFF. Fail closed to the legacy path.
 */
export function identityRelationshipsEnabled(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return env[IDENTITY_RELATIONSHIPS_FLAG_ENV] === 'on';
}

/** Hard ceiling on relationship rows one live-set read may materialise. */
export const LIVE_SET_MAX_ROWS = 1000;

export interface RelationshipParty {
  party_type: RelationshipPartyType;
  party_id: string;
}

export interface LiveLearnerSetQuery {
  tenantId: string;
  /** Leaf schools the caller is authorised for; empty means nothing. */
  organizationIds: readonly string[];
  parties: readonly RelationshipParty[];
  purpose: RelationshipPurpose;
  at: Date;
  /** Optional candidate learners (e.g. a forged child list): narrows only. */
  learnerIds?: readonly string[];
}

type LiveSetReader = Pick<Prisma.TransactionClient, 'learner_relationships'>;
type PartyReader = Pick<Prisma.TransactionClient, 'guardians'>;

const LIVE_STATES: readonly RelationshipState[] = ['active', 'narrowed'];
/** A principal holds at most this many guardian records in one tenant. */
const MAX_GUARDIAN_PARTIES = 20;

/**
 * Party records of one signed-in principal inside one tenant: every guardian
 * record bound to the principal's user id plus the principal itself. Contact
 * equality is never used (FR-010); only the server-verified user id.
 */
export async function resolvePrincipalParties(
  reader: PartyReader,
  tenantId: string,
  principalUserId: string,
): Promise<RelationshipParty[]> {
  if (!tenantId || !principalUserId) return [];
  const guardians = await reader.guardians.findMany({
    where: { tenant_id: tenantId, user_id: principalUserId },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: MAX_GUARDIAN_PARTIES,
  });
  return [
    ...guardians.map((g) => ({
      party_type: 'guardian' as const,
      party_id: g.id,
    })),
    { party_type: 'principal' as const, party_id: principalUserId },
  ];
}

function queryIsAnswerable(q: LiveLearnerSetQuery): boolean {
  return (
    !!q.tenantId &&
    q.organizationIds.length > 0 &&
    q.parties.length > 0 &&
    (RELATIONSHIP_PURPOSES as readonly string[]).includes(q.purpose) &&
    !Number.isNaN(q.at.getTime()) &&
    (q.learnerIds === undefined || q.learnerIds.length > 0)
  );
}

/**
 * The sorted, de-duplicated live learner ids. An unanswerable query (no
 * school, no party, unknown purpose, empty candidate list) is the empty set:
 * deny by default. Every row is re-checked in memory against tenant, school,
 * party, purpose and the live rule, so a widened query can never widen the
 * answer.
 */
export async function resolveLiveLearnerSet(
  reader: LiveSetReader,
  q: LiveLearnerSetQuery,
): Promise<string[]> {
  if (!queryIsAnswerable(q)) return [];
  const orgs = [...new Set(q.organizationIds)];
  const rows = await reader.learner_relationships.findMany({
    where: {
      tenant_id: q.tenantId,
      organization_id: { in: orgs },
      purpose: q.purpose,
      state: { in: [...LIVE_STATES] },
      effective_from: { lte: q.at },
      ...(q.learnerIds ? { learner_id: { in: [...q.learnerIds] } } : {}),
      AND: [
        { OR: [{ effective_to: null }, { effective_to: { gt: q.at } }] },
        {
          OR: q.parties.map((p) => ({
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
  const partyKeys = new Set(
    q.parties.map((p) => `${p.party_type}:${p.party_id}`),
  );
  const candidates = q.learnerIds ? new Set(q.learnerIds) : null;
  const out = new Set<string>();
  for (const row of rows) {
    if (row.tenant_id !== q.tenantId) continue;
    if (!orgSet.has(row.organization_id)) continue;
    if (row.purpose !== q.purpose) continue;
    if (!partyKeys.has(`${row.party_type}:${row.party_id}`)) continue;
    if (candidates && !candidates.has(row.learner_id)) continue;
    const live = isRelationshipLive(
      {
        learner_id: row.learner_id,
        party_type: row.party_type as RelationshipPartyType,
        party_id: row.party_id,
        purpose: row.purpose as RelationshipPurpose,
        state: row.state as RelationshipState,
        effective_from: row.effective_from,
        effective_to: row.effective_to,
      },
      q.at,
    );
    if (live) out.add(row.learner_id);
  }
  return [...out].sort();
}
