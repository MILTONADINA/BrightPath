import type { Prisma } from '@prisma/client';
import { PayloadTooLargeException } from '@nestjs/common';
import { operationDisabled } from './identity-requirement-gate';
import {
  identityRelationshipsEnabled,
  LIVE_SET_MAX_ROWS,
  resolvePrincipalParties,
} from './learner-relationship-live-set.helper';
import {
  isRelationshipLive,
  RELATIONSHIP_PURPOSES,
  type RelationshipPartyType,
  type RelationshipPurpose,
  type RelationshipState,
} from './learner-relationship.rules';
import type { RelationshipActorContext } from './learner-relationship-write.helper';
import type {
  IdentityGuardianSelfViewLearnerDto,
  IdentityGuardianSelfViewPageDto,
} from './dto/identity-guardian-self-view.dto';

/**
 * Feature 21 guardian/payer self-view: "The live learner set and purposes
 * only" (screen requirements), FR-001, FR-002, FR-009, FR-018
 * (BP-BLUEPRINT-0110-R01-AC-001) and the sibling-leaf rule (R14).
 *
 * The party set is derived from the verified principal (its own principal id
 * plus the guardian records bound to that user id in the tenant); no parent
 * or guardian id is ever accepted from the request. Schools come from the
 * RolesGuard scope, re-read with a tenant predicate. A learner is listed at
 * one leaf school only when the learner currently belongs to that school and
 * the principal holds a LIVE relationship filed at that same school; purposes
 * are limited to those the release profile admits. Prisma bypasses RLS, so
 * every read carries tenant and school predicates and every row is re-checked
 * in memory. Flag identity.relationships OFF: the operation is disabled.
 */

type SelfViewReader = Pick<
  Prisma.TransactionClient,
  'learner_relationships' | 'guardians' | 'organizations' | 'students'
>;

type Env = Readonly<Record<string, string | undefined>>;

export interface GuardianSelfViewQuery {
  cursor?: string;
  limit?: number;
}

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;
const MAX_TENANT_ORGANIZATIONS = 500;
const LIVE_STATES: RelationshipState[] = ['active', 'narrowed'];

function pageSize(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return DEFAULT_LIMIT;
  return Math.min(MAX_LIMIT, Math.max(1, Math.trunc(limit)));
}

function parseCursor(cursor: string | undefined): [string, string] | null {
  if (!cursor) return null;
  const [org, learner] = cursor.toLowerCase().split('_');
  return org && learner ? [org, learner] : null;
}

const keyOf = (org: string, learner: string) => `${org}_${learner}`;

/** The caller's leaf schools that really belong to the tenant. */
export async function scopedOrganizationIds(
  reader: Pick<Prisma.TransactionClient, 'organizations'>,
  ctx: RelationshipActorContext,
): Promise<string[]> {
  if (!ctx.scope.tenantWide && ctx.scope.organizationIds.length === 0) {
    return [];
  }
  const rows = await reader.organizations.findMany({
    where: {
      tenant_id: ctx.tenantId,
      ...(ctx.scope.tenantWide
        ? {}
        : { id: { in: [...new Set(ctx.scope.organizationIds)] } }),
    },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: MAX_TENANT_ORGANIZATIONS,
  });
  return rows.map((r) => r.id);
}

/** One page of the principal's live learners, per leaf school. */
export async function readGuardianSelfView(
  reader: SelfViewReader,
  ctx: RelationshipActorContext,
  purposes: readonly RelationshipPurpose[],
  query: GuardianSelfViewQuery,
  env: Env = process.env,
  at: Date = new Date(),
): Promise<IdentityGuardianSelfViewPageDto> {
  if (!identityRelationshipsEnabled(env)) throw operationDisabled();
  const empty = { items: [], next_cursor: null, complete: true };
  const wanted = RELATIONSHIP_PURPOSES.filter((p) => purposes.includes(p));
  if (wanted.length === 0 || !ctx.tenantId || !ctx.actorUserId) return empty;
  const [parties, orgs] = await Promise.all([
    resolvePrincipalParties(reader, ctx.tenantId, ctx.actorUserId),
    scopedOrganizationIds(reader, ctx),
  ]);
  if (parties.length === 0 || orgs.length === 0) return empty;
  const after = parseCursor(query.cursor);
  const rows = await reader.learner_relationships.findMany({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: { in: orgs },
      purpose: { in: wanted },
      state: { in: LIVE_STATES },
      effective_from: { lte: at },
      AND: [
        { OR: [{ effective_to: null }, { effective_to: { gt: at } }] },
        {
          OR: parties.map((p) => ({
            party_type: p.party_type,
            party_id: p.party_id,
          })),
        },
        ...(after
          ? [
              {
                OR: [
                  { organization_id: { gt: after[0] } },
                  { organization_id: after[0], learner_id: { gt: after[1] } },
                ],
              },
            ]
          : []),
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
    orderBy: [{ organization_id: 'asc' }, { learner_id: 'asc' }, { id: 'asc' }],
    take: LIVE_SET_MAX_ROWS + 1,
  });
  // Fail closed rather than answer from a truncated set.
  if (rows.length > LIVE_SET_MAX_ROWS) {
    throw new PayloadTooLargeException(
      'The learner relationship live set exceeded its ceiling; narrow the request',
    );
  }
  const orgSet = new Set(orgs);
  const wantedSet = new Set<string>(wanted);
  const partyKeys = new Set(
    parties.map((p) => `${p.party_type}:${p.party_id}`),
  );
  const afterKey = after ? keyOf(after[0], after[1]) : null;
  const groups = new Map<
    string,
    { org: string; learner: string; purposes: Set<string> }
  >();
  for (const row of rows) {
    if (row.tenant_id !== ctx.tenantId || !orgSet.has(row.organization_id))
      continue;
    if (!wantedSet.has(row.purpose)) continue;
    if (!partyKeys.has(`${row.party_type}:${row.party_id}`)) continue;
    const key = keyOf(row.organization_id, row.learner_id);
    if (afterKey !== null && key <= afterKey) continue;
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
      at,
    );
    if (!live) continue;
    const group = groups.get(key) ?? {
      org: row.organization_id,
      learner: row.learner_id,
      purposes: new Set<string>(),
    };
    group.purposes.add(row.purpose);
    groups.set(key, group);
  }
  if (groups.size === 0) return empty;
  const values = [...groups.values()];
  // R14: the learner must currently belong to the school the relationship is
  // filed at, inside the tenant, and not be soft-deleted.
  const students = await reader.students.findMany({
    where: {
      tenant_id: ctx.tenantId,
      id: { in: [...new Set(values.map((g) => g.learner))] },
      organization_id: { in: [...new Set(values.map((g) => g.org))] },
      deleted_at: null,
    },
    select: {
      id: true,
      organization_id: true,
      first_name: true,
      last_name: true,
      preferred_name: true,
    },
    take: LIVE_SET_MAX_ROWS,
  });
  const enrolled = new Set(students.map((s) => keyOf(s.organization_id, s.id)));
  const names = new Map(
    students.map((s) => [
      keyOf(s.organization_id, s.id),
      [s.preferred_name || s.first_name, s.last_name].filter(Boolean).join(' '),
    ]),
  );
  const items: IdentityGuardianSelfViewLearnerDto[] = values
    .filter((g) => enrolled.has(keyOf(g.org, g.learner)))
    .sort((a, b) =>
      keyOf(a.org, a.learner) < keyOf(b.org, b.learner) ? -1 : 1,
    )
    .map((g) => {
      // AS-BA-AC13: the name labels a guardian's child; no other purpose gets it.
      const name = g.purposes.has('guardian')
        ? names.get(keyOf(g.org, g.learner))
        : undefined;
      return {
        learner_id: g.learner,
        organization_id: g.org,
        purposes: RELATIONSHIP_PURPOSES.filter((p) => g.purposes.has(p)),
        ...(name ? { learner_name: name } : {}),
      };
    });
  const limit = pageSize(query.limit);
  const page = items.slice(0, limit);
  const more = items.length > limit;
  const last = page[page.length - 1];
  return {
    items: page,
    next_cursor:
      more && last ? keyOf(last.organization_id, last.learner_id) : null,
    complete: !more,
  };
}
