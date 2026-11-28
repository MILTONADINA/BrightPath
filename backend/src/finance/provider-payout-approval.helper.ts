import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ProviderOperationGrantTable } from '../common/capabilities/provider-money-messages-identity.capabilities';
import {
  type ProviderOperationActor,
  type ProviderOperationView,
  assertCapabilityInSchool,
  toOperationView,
} from './provider-money-messages-identity.helper';
import {
  type DispatchDeps,
  dispatchOnce,
} from './provider-operation-dispatch.helper';
import {
  auditOperation,
  findEffect,
  findScopedIntent,
} from './provider-operation-store.helper';

/**
 * ProviderMoneyMessagesIdentityService.approvePayout, moved verbatim. The
 * service passes its Prisma client, grant table and a lazy dispatch-deps
 * factory explicitly; `deps()` is still only built when the marker wins.
 */
export async function approveProviderPayout(
  prisma: PrismaService,
  grants: ProviderOperationGrantTable,
  deps: () => DispatchDeps,
  actor: ProviderOperationActor,
  id: string,
): Promise<ProviderOperationView> {
  const scope = actor.scope.tenantWide
    ? 'tenant-wide'
    : actor.scope.organizationIds;
  const intent = await findScopedIntent(prisma, actor.tenantId, scope, id);
  if (intent.operation !== 'PAYOUT') {
    throw new DomainException(
      ErrorCode.PROVIDER_OPERATION_NOT_FOUND,
      'Operation not found',
    );
  }
  assertCapabilityInSchool(
    actor,
    grants,
    'finance.payout.approve',
    intent.organization_id,
  );
  if (intent.requested_by === actor.userId) {
    throw new ForbiddenException('The preparer of a payout cannot approve it');
  }
  const effect = await findEffect(prisma, intent);
  if (!effect) {
    throw new DomainException(
      ErrorCode.PROVIDER_OPERATION_NOT_FOUND,
      'Operation not found',
    );
  }
  if (intent.state === 'REQUESTED' && intent.approved_by === null) {
    const marked = await prisma.operation_intents.updateMany({
      where: {
        id: intent.id,
        tenant_id: intent.tenant_id,
        organization_id: intent.organization_id,
        approved_by: null,
      },
      data: { approved_by: actor.userId },
    });
    if (marked.count === 1) {
      intent.approved_by = actor.userId;
      await auditOperation(prisma, {
        tenantId: intent.tenant_id,
        organizationId: intent.organization_id,
        actorId: actor.userId,
        action: 'payout.approved',
        intentRef: intent.id,
        operation: 'PAYOUT',
        decisionId: intent.decision_id,
        outcome: 'APPROVED',
      });
      // Delayed effect: dispatchOnce re-derives authority first (FR-014).
      await dispatchOnce(deps(), intent, effect, actor.userId, new Date());
    }
  }
  return toOperationView(intent, effect);
}
