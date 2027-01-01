/**
 * Feature 55 FR-005 - record one reconciliation outcome. The receipt is locked,
 * the live grant and this session's second factor are read again in the writing
 * transaction before anything is answered or written, and one intent is bound to one person, receipt, outcome
 * and reason. Every refusal before the first write releases the intent.
 * Recording never applies or replays a provider effect.
 */
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { refuseOnHistoryGuard } from '../common/history-guard-refusal.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { isImpersonatedRequest } from '../common/request-identity';
import type { ApiProviderObservabilityReconcileDto } from './dto/provider-callback.dto';
import {
  RECONCILABLE_STATES,
  readReceiptInTx,
  receiptChanged,
  receiptNotFound,
  receiptSchoolWhere,
} from './provider-callback-reconciliation.helper';

/**
 * The provider session the guards read this request's second factor against.
 * A support session, or a request with no snapshot, proves none.
 */
export function provenSessionId(
  req: Parameters<typeof isImpersonatedRequest>[0] & {
    user?: { sub?: string | null };
  },
): string | null {
  if (isImpersonatedRequest(req)) return null;
  try {
    return requireRequestSnapshot(req).sessionId;
  } catch {
    return null;
  }
}

export interface ReconcileCommand {
  tenantId: string;
  actorId: string;
  id: string;
  dto: ApiProviderObservabilityReconcileDto;
  /** The acting school the guards admitted. */
  scope: ActorOrganizationScope;
  /** The provider session; null never proves a second factor. */
  sessionId: string | null;
}

/** The schools of the admitted scope where the grant is still live now. */
async function liveScope(
  tx: Prisma.TransactionClient,
  { tenantId, actorId, scope, sessionId }: ReconcileCommand,
): Promise<ActorOrganizationScope> {
  // Read after the lock: a proof that ran out during the wait refuses.
  const elevation = await loadSessionElevation(tx, actorId, sessionId);
  const held = await schoolsHolding(
    tenantId,
    actorId,
    'provider.callback.reconcile',
    new Date(),
    tx,
    elevation !== null,
  );
  const organizationIds = scope.organizationIds.filter((id) =>
    held.includes(id),
  );
  if (organizationIds.length === 0) {
    throw new ForbiddenException(
      'The capability for this operation is not granted.',
    );
  }
  return { tenantWide: false, organizationIds };
}

export async function reconcileInTx(
  tx: Prisma.TransactionClient,
  command: ReconcileCommand,
) {
  const { tenantId, actorId, id, dto } = command;
  const { scope, receipt } = await beforeWrite(async () => {
    await tx.$queryRaw(Prisma.sql`
      SELECT id FROM public.provider_callback_receipts
       WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid
       FOR UPDATE`);
    const scope = await liveScope(tx, command);
    // An intent is unique per tenant, so another school's use of it is seen
    // here and refused as reuse. Nothing of that row is answered.
    const prior = await tx.provider_callback_reconciliations.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
      select: {
        receipt_id: true,
        outcome: true,
        actor_id: true,
        reason: true,
      },
    });
    if (prior) {
      if (
        prior.receipt_id !== id ||
        prior.outcome !== dto.outcome ||
        prior.actor_id !== actorId ||
        prior.reason !== dto.reason
      ) {
        // Same code the shared IdempotencyInterceptor emits.
        throw new ConflictException({
          code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
          message: 'intent_id is already bound to a different reconciliation.',
        });
      }
      return { scope, receipt: null };
    }
    const receipt = await tx.provider_callback_receipts.findFirst({
      where: { id, tenant_id: tenantId, ...receiptSchoolWhere(scope) },
      select: { id: true, state: true, version: true, organization_id: true },
    });
    if (!receipt) throw receiptNotFound();
    if (
      receipt.version !== dto.base_version ||
      !RECONCILABLE_STATES.includes(receipt.state)
    ) {
      throw new DomainException(
        ErrorCode.PROVIDER_CALLBACK_RECEIPT_STALE,
        'Receipt changed or is no longer reconcilable; reload and retry',
      );
    }
    return { scope, receipt };
  });
  if (!receipt) return readReceiptInTx(tx, tenantId, scope, id);
  // Both writes are guarded history (gate [73]): a refusal by the database
  // guard is the declared stale-receipt error, never an unmapped 500.
  const updated = await refuseOnHistoryGuard(
    tx.provider_callback_receipts.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        version: dto.base_version,
        ...receiptSchoolWhere(scope),
      },
      data: { state: dto.outcome, version: { increment: 1 } },
    }),
    'provider_callback_receipts',
    receiptChanged,
  );
  if (updated.count !== 1) throw receiptChanged();
  await refuseOnHistoryGuard(
    tx.provider_callback_reconciliations.updateMany({
      where: {
        receipt_id: id,
        tenant_id: tenantId,
        outcome: null,
        ...receiptSchoolWhere(scope),
      },
      data: { outcome: dto.outcome, actor_id: actorId },
    }),
    'provider_callback_reconciliations',
    receiptChanged,
  );
  await tx.provider_callback_reconciliations.create({
    data: {
      tenant_id: tenantId,
      organization_id: receipt.organization_id,
      receipt_id: id,
      kind: 'OPERATOR',
      outcome: dto.outcome,
      reason: dto.reason,
      actor_id: actorId,
      intent_id: dto.intent_id,
    },
  });
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      school_id: receipt.organization_id,
      user_id: actorId,
      action: 'provider.callback.reconciled',
      resource_type: 'provider_callback_receipt',
      resource_id: id,
      changes: { outcome: dto.outcome, base_version: dto.base_version },
      status: 'success',
    },
  });
  return readReceiptInTx(tx, tenantId, scope, id);
}
