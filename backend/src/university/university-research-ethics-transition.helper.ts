import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { intentConflict } from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import {
  actedView,
  transitionDigest,
} from './university-research-ethics.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

/**
 * FR-007 / US-77.4 - ethics approval state changes. Each transition names the
 * states it may leave and the state it reaches. Revocation is terminal; only a
 * suspended approval can be reinstated. A transition takes effect at its own
 * instant (state_changed_at) and replays by its intent (state_intent_id).
 */
const ETHICS_TRANSITIONS = {
  suspend: { from: ['active'], to: 'suspended', change: 'suspended' },
  reinstate: { from: ['suspended'], to: 'active', change: 'reinstated' },
  revoke: { from: ['active', 'suspended'], to: 'revoked', change: 'revoked' },
} as const;
export type EthicsTransition = keyof typeof ETHICS_TRANSITIONS;

/**
 * Applies one transition inside tenant and school scope, in one transaction with
 * its audit entry. A repeat of the committed intent returns the committed row; a
 * different intent, or a state the transition cannot leave, is an intent
 * conflict.
 */
export async function applyEthicsTransition(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  scope: { projectId: string; organizationId: string },
  approvalId: string,
  intentId: string,
  action: EthicsTransition,
  fence?: (tx: Db) => Promise<void>,
) {
  const { tenantId, userId } = context;
  const spec = ETHICS_TRANSITIONS[action];
  const where = {
    id: approvalId,
    tenant_id: tenantId,
    organization_id: scope.organizationId,
    project_id: scope.projectId,
  };
  const current = await prisma.research_ethics_approvals.findFirst({ where });
  if (!current) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Ethics approval not found',
    );
  }
  const digest = transitionDigest(action, current.id, userId);
  if (current.state === spec.to) {
    if (
      current.state_intent_id === intentId &&
      current.state_intent_digest === digest
    ) {
      return actedView(current, userId);
    }
    throw intentConflict();
  }
  if (!(spec.from as readonly string[]).includes(current.state)) {
    throw intentConflict();
  }
  try {
    const row = await prisma.$transaction(async (tx: Db) => {
      await fence?.(tx);
      const changed = await tx.research_ethics_approvals.updateMany({
        where: { ...where, state: { in: [...spec.from] } },
        data: {
          state: spec.to,
          state_changed_at: new Date(),
          state_intent_id: intentId,
          state_intent_digest: digest,
        },
      });
      if (changed.count !== 1) throw intentConflict();
      const updated = await tx.research_ethics_approvals.findFirstOrThrow({
        where: { id: current.id, tenant_id: tenantId },
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: tenantId,
          user_id: userId,
          action: 'research.ethics.changed',
          resource_type: 'research_ethics_approval',
          resource_id: current.id,
          school_id: scope.organizationId,
          changes: { change: spec.change },
          status: 'success',
        },
      });
      return updated;
    });
    return actedView(row, userId);
  } catch (error) {
    if (isUniqueViolation(error)) throw intentConflict();
    throw error;
  }
}
