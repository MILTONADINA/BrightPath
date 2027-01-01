/**
 * BPB-API-REPLAY FR-006 / FR-007 — scoped load and durable audit fact of the
 * external-effect boundary. Every query carries tenant_id AND organization_id.
 */
import type { Prisma } from '@prisma/client';
import { isSendableEmail } from '../../communication/email/email-sandbox-transport';
import { withholdDelivery } from '../../identity/guardian-hold-recipient.helper';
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

/** Provider acceptance carries a reference; the state is never CONFIRMED here. */
export interface ApiReplayInitiateResult {
  readonly state: 'INDETERMINATE';
  readonly reference?: string;
  readonly withheld?: true;
}

/** Check the provider envelope, not the addresses used to reserve headroom. */
export async function emailWithheld(
  db: Pick<Prisma.TransactionClient, '$queryRaw' | 'audit_logs'>,
  row: { tenant_id: string; id: string },
  payload: unknown,
  learner?: string,
) {
  if (!isSendableEmail(payload)) return false;
  const addresses = [payload.to, payload.cc ?? [], payload.bcc ?? []].flat();
  return withholdDelivery(
    db,
    row.tenant_id,
    learner ?? null,
    addresses,
    row.id,
  );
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
      tenant_id: true,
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

type EffectWriter = Pick<
  Prisma.TransactionClient,
  'api_replay_external_effects' | 'api_replay_effect_events'
>;

/**
 * Compare-and-set RESERVED -> INDETERMINATE and record the durable audit fact
 * BEFORE the provider is called. False means another caller already claimed
 * the effect: the retry is reconciled, never re-sent.
 */
export async function claimApiReplayEffectIndeterminate(
  db: EffectWriter,
  scope: ApiReplayEffectScope,
  effectId: string,
): Promise<boolean> {
  const claimed = await db.api_replay_external_effects.updateMany({
    where: {
      id: effectId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      state: 'RESERVED',
    },
    data: { state: 'INDETERMINATE', updated_at: new Date() },
  });
  if (claimed.count !== 1) return false;
  await recordApiReplayEffectEvent(
    db,
    scope,
    effectId,
    'idempotency.indeterminate',
  );
  return true;
}
