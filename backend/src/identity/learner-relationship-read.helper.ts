import type { Prisma } from '@prisma/client';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import {
  findScopedLearner,
  type RelationshipActorContext,
} from './learner-relationship-write.helper';
import type {
  IdentityLearnerRelationshipDto,
  IdentityLearnerRelationshipListQueryDto,
  IdentityLearnerRelationshipPageDto,
} from './dto/identity-learner-relationship.dto';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

/**
 * Bounded, scoped reads of learner relationships (FR-001, FR-002).
 * Every query carries tenant_id AND the caller's school predicate; a list is
 * keyset-paginated (default 25, at most 100) and declares completeness.
 */

type Reader = Pick<
  Prisma.TransactionClient,
  'learner_relationships' | 'students'
>;

const SELECT = {
  id: true,
  organization_id: true,
  learner_id: true,
  party_type: true,
  party_id: true,
  purpose: true,
  state: true,
  effective_from: true,
  effective_to: true,
  version: true,
  created_at: true,
} as const;

export interface RelationshipRow {
  id: string;
  organization_id: string;
  learner_id: string;
  party_type: string;
  party_id: string;
  purpose: string;
  state: string;
  effective_from: Date;
  effective_to: Date | null;
  version: number;
  created_at: Date;
}

export const DEFAULT_PAGE = 25;
export const MAX_PAGE = 100;

export function toRelationshipView(
  row: RelationshipRow,
): IdentityLearnerRelationshipDto {
  return {
    id: row.id,
    learner_id: row.learner_id,
    party_type: row.party_type,
    party_id: row.party_id,
    purpose: row.purpose,
    state: row.state,
    effective_from: row.effective_from.toISOString(),
    effective_to: row.effective_to ? row.effective_to.toISOString() : null,
    version: row.version,
  };
}

/** One relationship inside tenant and the caller's schools, or null. */
export async function readRelationship(
  reader: Reader,
  ctx: RelationshipActorContext,
  relationshipId: string,
): Promise<RelationshipRow | null> {
  return reader.learner_relationships.findFirst({
    where: {
      id: relationshipId,
      tenant_id: ctx.tenantId,
      ...requiredOrganizationRecordScopeWhere(ctx.scope),
    },
    select: SELECT,
  });
}

export async function listLearnerRelationships(
  reader: Reader,
  ctx: RelationshipActorContext,
  learnerId: string,
  query: IdentityLearnerRelationshipListQueryDto,
): Promise<IdentityLearnerRelationshipPageDto> {
  const learner = await findScopedLearner(
    reader as Prisma.TransactionClient,
    ctx,
    learnerId,
  );
  const limit = Math.min(Math.max(query.limit ?? DEFAULT_PAGE, 1), MAX_PAGE);
  const rows = await reader.learner_relationships.findMany({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: learner.organization_id,
      learner_id: learner.id,
      ...(query.purpose ? { purpose: query.purpose } : {}),
    },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    ...callerCursorArgs(query.cursor),
    take: limit + 1,
    select: SELECT,
  });
  const page = rows.slice(0, limit);
  const more = rows.length > limit;
  return {
    items: page.map(toRelationshipView),
    next_cursor: more ? page[page.length - 1].id : null,
    complete: !more,
  };
}
