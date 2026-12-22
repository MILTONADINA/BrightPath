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
 * once per (actor, operation, intent). The same body replays the stored
 * response; another body under the same intent is refused before any write.
 * Must run inside the effect's transaction.
 */
export async function runWithControlIntent<T extends object>(
  tx: Pick<Tx, 'locale_policy_control_intents'>,
  intent: ControlIntent,
  effect: () => Promise<T>,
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
    select: { effect_digest: true, response: true },
  });
  if (stored) {
    if (stored.effect_digest !== digest)
      throw new LocalePolicyRefusalException('IDEMPOTENCY_KEY_REUSED');
    return stored.response as unknown as T;
  }
  const response = await effect();
  await tx.locale_policy_control_intents.create({
    data: {
      ...key,
      effect_digest: digest,
      response: JSON.parse(JSON.stringify(response)) as Prisma.InputJsonObject,
    },
  });
  return response;
}
