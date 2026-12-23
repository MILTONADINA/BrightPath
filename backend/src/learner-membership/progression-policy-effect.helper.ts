import { HttpException } from '@nestjs/common';
import type { Prisma, PrismaClient } from '@prisma/client';
import { roleGrantDigest } from '../auth/role-grants/role-grant-rules.helper';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { intentReusedWithDifferentRequest } from './learner-membership-errors.helper';
import type { ProgressionPolicyActor } from './progression-policy-contract';

type Tx = Prisma.TransactionClient;

export interface PolicyEffect {
  operation: 'draft' | 'approve';
  intentId: string;
  input: Record<string, unknown>;
  /** Decides who may do this; runs before any replay is answered. */
  authorize: (tx: Tx) => Promise<unknown>;
  work: (tx: Tx) => Promise<Prisma.InputJsonObject>;
}

/**
 * Every coded refusal of a policy operation is raised before any write or
 * inside its transaction, which rolls back, so the Idempotency-Key is released.
 * Any other failure (a lost commit) stays unmarked and visibly indeterminate.
 */
export async function refusingWithoutEffect<T>(
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof HttpException)
      Object.defineProperty(error, 'provenNoEffect', {
        value: true,
        enumerable: false,
        configurable: true,
      });
    throw error;
  }
}

/** One policy effect per intent: the stored result answers every replay. */
export function policyEffect(
  prisma: Pick<PrismaClient, '$transaction'>,
  actor: ProgressionPolicyActor,
  effect: PolicyEffect,
) {
  return withNaturalKeyLock(
    prisma,
    'progression-policy-school',
    [actor.tenantId, actor.organizationId],
    async (tx) => {
      await effect.authorize(tx);
      const where = {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
      };
      const digest = roleGrantDigest(effect.operation, {
        ...effect.input,
        actor_id: actor.actorId,
      });
      const replay = await tx.progression_policy_intents.findFirst({
        where: { ...where, intent_id: effect.intentId },
      });
      if (replay) {
        if (
          replay.actor_id !== actor.actorId ||
          replay.request_digest !== digest ||
          replay.operation !== effect.operation
        ) {
          throw intentReusedWithDifferentRequest();
        }
        return replay.result;
      }
      const result = await effect.work(tx);
      await tx.progression_policy_intents.create({
        data: {
          ...where,
          actor_id: actor.actorId,
          intent_id: effect.intentId,
          operation: effect.operation,
          request_digest: digest,
          result,
        },
      });
      return result;
    },
  );
}
