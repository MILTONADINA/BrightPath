import { ConflictException } from '@nestjs/common';
import { effectDigest } from '../clinical-effects/clinical-effect.contract';

/** The persisted obligation fields the service reads back. */
export type ObligationRow = {
  id: string;
  tenant_id: string;
  organization_id: string;
  learner_id: string;
  encounter_id: string;
  creator_actor_id: string;
  intent_id: string;
  service_item_ref: string;
  currency_code: string;
  amount: { toString(): string };
  payer_ref: string;
  obligation_state: string;
  dispatch_state: string;
  effect_digest: string;
};

export type ObligationContent = {
  service_item_ref: string;
  currency_code: string;
  amount: string;
  payer_ref: string;
};

/** Two-decimal money string, so "120" and "120.00" compare equal. No floats. */
function canonicalAmount(value: string): string {
  const [whole, fraction = ''] = value.split('.');
  return `${whole}.${(fraction + '00').slice(0, 2)}`;
}

/**
 * Result returned to the caller. Money is a decimal string (never a float).
 * Clinical linkage (encounter, learner) is not returned.
 */
export function toObligationResult(row: ObligationRow, replayed: boolean) {
  return {
    id: row.id,
    service_item_ref: row.service_item_ref,
    currency_code: row.currency_code,
    amount: canonicalAmount(row.amount.toString()),
    payer_ref: row.payer_ref,
    obligation_state: row.obligation_state,
    dispatch_state: row.dispatch_state,
    replayed,
  };
}

/**
 * Effect digest for one obligation (FR-011). Binds the operation, actor, school,
 * intent, learner, encounter and the minimum financial content.
 */
export function obligationDigest(
  binding: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    intentId: string;
  },
  learnerId: string,
  encounterId: string,
  dto: ObligationContent,
): string {
  return effectDigest('clinical-obligation.create', binding, {
    learner_id: learnerId,
    encounter_id: encounterId,
    service_item_ref: dto.service_item_ref,
    currency_code: dto.currency_code,
    amount: canonicalAmount(dto.amount),
    payer_ref: dto.payer_ref,
  });
}

/** A replayed intent must match the stored effect digest; a reused intent for another effect conflicts. */
export function assertBillingReplay(row: ObligationRow, digest: string): void {
  if (row.effect_digest !== digest) {
    throw new ConflictException(
      'This intent id was used for a different obligation',
    );
  }
}
