import type { Prisma } from '@prisma/client';
import { PayloadTooLargeException } from '@nestjs/common';
import { LIVE_SET_MAX_ROWS } from '../identity/learner-relationship-live-set.helper';
import {
  isRelationshipLive,
  type RelationshipState,
} from '../identity/learner-relationship.rules';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import { leafWhere } from './finance-adjustments-scope.helper';

export interface LiveSponsorship {
  readonly id: string;
  readonly learnerId: string;
}

/**
 * The caller's LIVE sponsor relationships (Feature 21 rule `isRelationshipLive`,
 * read only) in the caller's tenant and the one school its grant names: a
 * principal-type party equal to the caller, purpose `sponsor`, state active or
 * narrowed, inside its effective interval. Re-read on every request, so a
 * revoked, ended, disputed or superseded relationship is absent at once. Every
 * row is re-checked in memory against the scope, so a widened query cannot
 * widen the answer.
 */
export async function liveSponsorships(
  reader: Pick<Prisma.TransactionClient, 'learner_relationships'>,
  p: FinanceAdjustmentsPrincipal,
  at: Date = new Date(),
): Promise<LiveSponsorship[]> {
  const rows = await reader.learner_relationships.findMany({
    where: {
      ...leafWhere(p),
      party_type: 'principal',
      party_id: p.actorId,
      purpose: 'sponsor',
      state: { in: ['active', 'narrowed'] },
      effective_from: { lte: at },
      AND: [{ OR: [{ effective_to: null }, { effective_to: { gt: at } }] }],
    },
    select: {
      id: true,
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
    orderBy: { id: 'asc' },
    take: LIVE_SET_MAX_ROWS + 1,
  });
  // Fail closed rather than answer from a truncated set.
  if (rows.length > LIVE_SET_MAX_ROWS) {
    throw new PayloadTooLargeException(
      'The sponsor relationship set exceeded its ceiling; narrow the request',
    );
  }
  return rows
    .filter(
      (r) =>
        r.tenant_id === p.tenantId &&
        r.organization_id === p.organizationId &&
        r.party_type === 'principal' &&
        r.party_id === p.actorId &&
        r.purpose === 'sponsor' &&
        isRelationshipLive(
          {
            learner_id: r.learner_id,
            party_type: 'principal',
            party_id: r.party_id,
            purpose: r.purpose,
            state: r.state as RelationshipState,
            effective_from: r.effective_from,
            effective_to: r.effective_to,
          },
          at,
        ),
    )
    .map((r) => ({ id: r.id, learnerId: r.learner_id }));
}
