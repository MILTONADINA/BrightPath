import { ConflictException } from '@nestjs/common';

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
};

export type ObligationContent = {
  service_item_ref: string;
  currency_code: string;
  amount: string;
  payer_ref: string;
};

/** Two-decimal money string, so "120" and "120.00" compare equal. No floats. */
export function canonicalAmount(value: string): string {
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
    replayed,
  };
}

/** A replayed intent must carry the same content; a reused intent for other content conflicts. */
export function assertBillingReplay(
  row: ObligationRow,
  actorId: string,
  learnerId: string,
  encounterId: string,
  dto: ObligationContent,
): void {
  const same =
    row.creator_actor_id === actorId &&
    row.learner_id === learnerId &&
    row.encounter_id === encounterId &&
    row.service_item_ref === dto.service_item_ref &&
    row.currency_code === dto.currency_code &&
    canonicalAmount(row.amount.toString()) === canonicalAmount(dto.amount) &&
    row.payer_ref === dto.payer_ref;
  if (!same) {
    throw new ConflictException(
      'This intent id was used for a different obligation',
    );
  }
}
