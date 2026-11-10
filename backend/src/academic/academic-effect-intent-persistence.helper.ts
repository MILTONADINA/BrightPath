import type { Prisma } from '@prisma/client';
import {
  resolveEffectIntent,
  type EffectOperation,
  type StoredEffectIntent,
} from './academic-effect-intent.helper';
import { AcademicStructureRefusalException } from './academic-structure.helper';

type Tx = Prisma.TransactionClient;

export interface EffectIntentScope {
  tenantId: string;
  organizationId: string;
  actorId: string;
  operation: EffectOperation;
  key: string;
  digest: string;
}

/** Storage of one intent: read the stored intent for the key, and record the response. */
export interface EffectIntentStore {
  find: () => Promise<StoredEffectIntent | null>;
  record: (response: object) => Promise<void>;
}

/**
 * Runs one effect under its intent. A stored intent with the same digest replays its response
 * and runs nothing; a different digest is refused before any write; no intent runs the effect
 * once and records its response. A refused effect throws, so nothing is recorded.
 */
export async function runIntentOnce<T extends object>(
  store: EffectIntentStore,
  digest: string,
  effect: () => Promise<T>,
): Promise<T> {
  const decision = resolveEffectIntent(await store.find(), digest);
  if (!decision.ok) {
    throw new AcademicStructureRefusalException(decision.refusal);
  }
  if (decision.value.kind === 'REPLAY') {
    return decision.value.response as T;
  }
  const response = await effect();
  await store.record(response);
  return response;
}

/**
 * Runs an effectful policy or definition mutation under its Idempotency-Key (FR-005).
 * Must be called inside the transaction that holds the school row lock, so a concurrent retry
 * waits for the first attempt and then replays its stored response.
 */
export function runWithEffectIntent<T extends object>(
  tx: Tx,
  scope: EffectIntentScope,
  effect: () => Promise<T>,
): Promise<T> {
  const key = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    operation: scope.operation,
    idempotency_key: scope.key,
  };
  return runIntentOnce(
    {
      find: () =>
        tx.academic_effect_intents.findUnique({
          where: {
            tenant_id_organization_id_operation_idempotency_key: key,
          },
          select: { effect_digest: true, response: true },
        }),
      record: async (response) => {
        await tx.academic_effect_intents.create({
          data: {
            ...key,
            effect_digest: scope.digest,
            response: JSON.parse(
              JSON.stringify(response),
            ) as Prisma.InputJsonObject,
            actor_id: scope.actorId,
          },
        });
      },
    },
    scope.digest,
    effect,
  );
}
