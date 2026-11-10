/**
 * BPB-API-REPLAY FR-006 / FR-007 — scoped load and durable audit fact of the
 * external-effect boundary. Every query carries tenant_id AND organization_id.
 */
import type { Prisma } from '@prisma/client';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';

export interface ApiReplayEffectScope {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly actorId: string;
}

export interface ApiReplayEffectIntent {
  readonly intentId: string;
  readonly catalogueOperationId: string;
  readonly provider: string;
}

export type ApiReplayEffectEvent =
  | 'idempotency.reserved'
  | 'idempotency.indeterminate'
  | 'idempotency.reconciled'
  | 'idempotency.denied';

type EffectReader = Pick<
  Prisma.TransactionClient,
  'api_replay_external_effects'
>;

export async function loadApiReplayEffect(
  db: EffectReader,
  scope: ApiReplayEffectScope,
  effectId: string,
) {
  const row = await db.api_replay_external_effects.findFirst({
    where: {
      id: effectId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: {
      id: true,
      intent_id: true,
      catalogue_operation_id: true,
      actor_id: true,
      provider: true,
      state: true,
      provider_reference: true,
      headroom_reservation: true,
    },
  });
  if (!row) {
    throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Effect not found');
  }
  return { ...row, catalogueOperationId: row.catalogue_operation_id };
}

export async function recordApiReplayEffectEvent(
  db: Pick<Prisma.TransactionClient, 'api_replay_effect_events'>,
  scope: ApiReplayEffectScope,
  effectId: string,
  event: ApiReplayEffectEvent,
): Promise<void> {
  await db.api_replay_effect_events.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      effect_id: effectId,
      event,
      actor_id: scope.actorId,
    },
  });
}
