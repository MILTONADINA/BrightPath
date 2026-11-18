import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { LocalePolicyRefusal } from '../common/graph-locale-policy-policy-helper';
import { LocalePolicyRefusalException } from './locale-policy-request';
import type { LocalePolicyOperationId } from './locale-policy-operations.catalogue';

type Tx = Prisma.TransactionClient;

/** Deterministic JSON: sorted keys, undefined dropped, so equal bodies hash equally. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const child = (value as Record<string, unknown>)[key];
      if (child !== undefined) out[key] = canonical(child);
    }
    return out;
  }
  return value;
}

/**
 * FR-003 semantic digest: operation, target and the effect-defining body. The
 * intent id itself is excluded so the digest names the effect, not the attempt.
 */
export function localePolicyDigest(
  operation: LocalePolicyOperationId,
  targetId: string | null,
  body: Record<string, unknown>,
): string {
  const { intent_id: _ignored, ...effect } = body;
  const normalised = JSON.parse(JSON.stringify(effect)) as unknown;
  return createHash('sha256')
    .update(
      JSON.stringify(
        canonical({ operation, target_id: targetId, body: normalised }),
      ),
      'utf8',
    )
    .digest('hex');
}

export interface LocalePolicyIntentScope {
  tenantId: string;
  organizationId: string;
  actorId: string;
  operation: LocalePolicyOperationId;
  intentId: string;
  digest: string;
}

/**
 * ZERO_OR_ONE (FR-003): run the effect at most once per (tenant, school,
 * operation, intent). A stored intent with the same digest and actor replays its
 * response with no new effect; a different digest or actor under the same intent
 * is refused before any write. Must run inside the effect's transaction.
 */
export async function runWithLocalePolicyIntent<T extends object>(
  tx: Tx,
  scope: LocalePolicyIntentScope,
  effect: () => Promise<T>,
): Promise<T> {
  const key = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    operation: scope.operation,
    intent_id: scope.intentId,
  };
  // A concurrent attempt of the same intent races on the unique key; the loser
  // aborts with INTENT_IN_FLIGHT (mapUniqueRace) and its retry replays.
  const stored = await tx.locale_policy_effect_intents.findUnique({
    where: { tenant_id_organization_id_operation_intent_id: key },
    select: { effect_digest: true, actor_id: true, response: true },
  });
  if (stored) {
    if (
      stored.effect_digest !== scope.digest ||
      stored.actor_id !== scope.actorId
    ) {
      throw new LocalePolicyRefusalException('IDEMPOTENCY_KEY_REUSED');
    }
    return stored.response as unknown as T;
  }
  const response = await effect();
  await tx.locale_policy_effect_intents.create({
    data: {
      ...key,
      effect_digest: scope.digest,
      actor_id: scope.actorId,
      response: JSON.parse(JSON.stringify(response)) as Prisma.InputJsonObject,
    },
  });
  return response;
}

/**
 * A unique-index race surfaces after the transaction aborts. A race on the
 * intent key means a concurrent attempt of the same intent is committing: the
 * client reloads or retries the same intent and gets the replay. Any other
 * unique race maps to the operation's own conflict refusal, when it has one.
 */
export async function mapUniqueRace<T>(
  work: () => Promise<T>,
  otherConflict: LocalePolicyRefusal | null,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const target = JSON.stringify(error.meta?.target ?? '');
      if (/intent/.test(target))
        throw new LocalePolicyRefusalException('INTENT_IN_FLIGHT');
      if (otherConflict) throw new LocalePolicyRefusalException(otherConflict);
    }
    throw error;
  }
}
