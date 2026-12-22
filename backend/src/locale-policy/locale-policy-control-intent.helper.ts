import { Prisma } from '@prisma/client';
import { localePolicyDigest } from './locale-policy-intent.helper';
import type { LocalePolicyOperationId } from './locale-policy-operations.catalogue';
import { LocalePolicyRefusalException } from './locale-policy-request';

type Tx = Prisma.TransactionClient;

export interface ControlIntent {
  actorId: string;
  operation: LocalePolicyOperationId;
  targetId: string | null;
  body: { intent_id: string };
}

/**
 * ZERO_OR_ONE for writes that have no school (LC-006): the effect runs at most
 * once per (actor, operation, intent). The same body replays the record it
 * made, read back from its append-only row; another body under the same intent
 * is refused before any write. Must run inside the effect's transaction.
 */
export async function runWithControlIntent<T extends { id: string }>(
  tx: Pick<Tx, 'locale_policy_control_intents' | 'control_plane_audit_facts'>,
  intent: ControlIntent,
  record: {
    create: () => Promise<T>;
    read: (id: string) => Promise<T>;
  },
): Promise<T> {
  const key = {
    actor_id: intent.actorId,
    operation: intent.operation,
    intent_id: intent.body.intent_id,
  };
  const digest = localePolicyDigest(intent.operation, intent.targetId, {
    ...intent.body,
  });
  const stored = await tx.locale_policy_control_intents.findFirst({
    where: key,
    select: { effect_digest: true, record_id: true },
  });
  if (stored) {
    if (stored.effect_digest !== digest)
      throw new LocalePolicyRefusalException('IDEMPOTENCY_KEY_REUSED');
    return record.read(stored.record_id);
  }
  const made = await record.create();
  // FR-004: the audit fact commits or rolls back with its effect; ids only.
  await tx.control_plane_audit_facts.create({
    data: {
      action: intent.operation,
      resource_type: 'locale_policy_record',
      resource_id: made.id,
      outcome_code: 'APPLIED',
      actor_id: intent.actorId,
    },
  });
  await tx.locale_policy_control_intents.create({
    data: { ...key, effect_digest: digest, record_id: made.id },
  });
  return made;
}
