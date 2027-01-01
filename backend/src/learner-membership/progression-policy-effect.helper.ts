import { HttpException } from '@nestjs/common';
import type { Prisma, PrismaClient } from '@prisma/client';
import { roleGrantDigest } from '../auth/role-grants/role-grant-rules.helper';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { intentReusedWithDifferentRequest } from './learner-membership-errors.helper';
import type {
  ProgressionPolicyActor,
  ProgressionPolicyDraft,
  ProgressionPolicyRecord,
} from './progression-policy-contract';
import {
  policySnapshot,
  type PolicyVersionRow,
} from './progression-policy-view.helper';

type Tx = Prisma.TransactionClient;

/** The status each operation answers, whatever happens to the version later. */
const ANSWERED_STATUS = { draft: 'draft', approve: 'approved' } as const;

export interface PolicyEffect {
  operation: keyof typeof ANSWERED_STATUS;
  intentId: string;
  input: Record<string, unknown> & ProgressionPolicyRecord;
  /** Decides who may do this; runs before any replay is answered. */
  authorize: (tx: Tx) => Promise<unknown>;
  /** Performs the effect and returns the version as the answer states it. */
  work: (tx: Tx) => Promise<PolicyVersionRow>;
  /** The stored intent; read by the service class (INV-VERIFY-078 evidence). */
  recorded: (tx: Tx) => Promise<RecordedIntent | null>;
}

type RecordedIntent = Prisma.progression_policy_intentsGetPayload<object>;

/** Under the school lock, compare all decision references without storing a second copy. */
export async function sameOpenDraft(
  tx: Tx,
  actor: ProgressionPolicyActor,
  input: ProgressionPolicyDraft,
  latest: { id: string; status: string; drafted_by: string | null },
) {
  if (latest.status !== 'draft' || latest.drafted_by !== actor.actorId)
    return false;
  const original = await tx.progression_policy_intents.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      actor_id: actor.actorId,
      version_id: latest.id,
      operation: 'draft',
    },
  });
  return (
    original &&
    original.request_digest ===
      roleGrantDigest('draft', {
        ...input,
        intent_id: original.intent_id,
        actor_id: actor.actorId,
      })
  );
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

/** One policy effect per intent; every replay answers what the first answered. */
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
      const replay = await effect.recorded(tx);
      if (replay) {
        if (
          replay.actor_id !== actor.actorId ||
          replay.request_digest !== digest ||
          replay.operation !== effect.operation
        ) {
          throw intentReusedWithDifferentRequest();
        }
        const version = await tx.progression_policy_versions.findFirst({
          where: { ...where, id: replay.version_id },
        });
        // Not an HttpException: the intent did have an effect, so the replay
        // stays visibly indeterminate.
        if (!version)
          throw new Error(
            'Progression policy intent names no version of this school.',
          );
        return policySnapshot(
          {
            ...version,
            status: ANSWERED_STATUS[effect.operation],
            effective_to: replay.answered_effective_to,
          },
          effect.input,
        );
      }
      const row = await effect.work(tx);
      await tx.progression_policy_intents.create({
        data: {
          ...where,
          actor_id: actor.actorId,
          intent_id: effect.intentId,
          operation: effect.operation,
          request_digest: digest,
          version_id: row.id,
          answered_effective_to: row.effective_to,
        },
      });
      return policySnapshot(row, effect.input);
    },
  );
}

/** The stored answer of a request this school has already seen. */
export const recordedPolicyIntent = (
  tx: Prisma.TransactionClient,
  actor: ProgressionPolicyActor,
  intentId: string,
) =>
  tx.progression_policy_intents.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      intent_id: intentId,
    },
  });
