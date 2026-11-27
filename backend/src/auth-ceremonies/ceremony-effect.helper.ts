import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-015 (INV-CONC-002/008/022/023): every feature-05 mutating operation
 * declares ZERO_OR_ONE effect cardinality bound to operation, actor/scope,
 * intent_id and effect digest. Recovery and setup completion enforce it with
 * the artifact CAS (auth_ceremonies.claim_intent_id); the operations below use
 * the durable effect ledger `auth_ceremony_effects`.
 */
export const CEREMONY_EFFECT_CARDINALITY = Object.freeze({
  'auth.recovery.request': 'ZERO_OR_ONE',
  'auth.recovery.complete': 'ZERO_OR_ONE',
  'auth.setup.complete': 'ZERO_OR_ONE',
  'auth.mfa.enroll': 'ZERO_OR_ONE',
  'auth.mfa.challenge': 'ZERO_OR_ONE',
  'auth.mfa.replace': 'ZERO_OR_ONE',
  'auth.mfa.remove': 'ZERO_OR_ONE',
  'auth.identities.link': 'ZERO_OR_ONE',
  'auth.identities.unlink': 'ZERO_OR_ONE',
  'auth.identities.split': 'ZERO_OR_ONE',
  'applications.submit': 'ZERO_OR_ONE',
} as const);

export type CeremonyEffectOperation = keyof typeof CEREMONY_EFFECT_CARDINALITY;

function canonical(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
}

/** Digest of the semantic request; callers exclude secrets before passing it. */
export function effectDigest(semantic: unknown): string {
  return createHash('sha256').update(canonical(semantic)).digest('hex');
}

export interface EffectKey {
  operation: CeremonyEffectOperation;
  actorId: string;
  /** Server-derived scope, e.g. tenant id or tenant:school. */
  scope: string;
  intentId: string;
  digest: string;
}

export type EffectClaim =
  { kind: 'first' } | { kind: 'replay'; resultRef: string | null };

type Tx = Pick<PrismaService, '$queryRaw'>;

/**
 * Claims the single effect slot inside the caller's transaction. A second
 * call with the same digest is a replay of the exact operation; a different
 * digest under the same intent is IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.
 */
export async function claimEffect(
  tx: Tx,
  key: EffectKey,
): Promise<EffectClaim> {
  const inserted = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    INSERT INTO public.auth_ceremony_effects
      (operation, actor_id, scope, intent_id, effect_digest, cardinality)
    VALUES (${key.operation}, ${key.actorId}::uuid, ${key.scope}, ${key.intentId},
            ${key.digest}, 'ZERO_OR_ONE')
    ON CONFLICT (operation, actor_id, scope, intent_id) DO NOTHING
    RETURNING id`);
  if (inserted.length === 1) return { kind: 'first' };
  const rows = await tx.$queryRaw<
    Array<{ effect_digest: string; result_ref: string | null }>
  >(Prisma.sql`
    SELECT effect_digest, result_ref FROM public.auth_ceremony_effects
     WHERE operation = ${key.operation} AND actor_id = ${key.actorId}::uuid
       AND scope = ${key.scope} AND intent_id = ${key.intentId}
     LIMIT 1`);
  if (rows[0]?.effect_digest === key.digest) {
    return { kind: 'replay', resultRef: rows[0].result_ref };
  }
  throw new DomainException(
    ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    'This intent was already used for a different request.',
  );
}

export async function settleEffect(
  tx: Tx,
  key: EffectKey,
  resultRef: string,
): Promise<void> {
  await tx.$queryRaw(Prisma.sql`
    UPDATE public.auth_ceremony_effects SET result_ref = ${resultRef}
     WHERE operation = ${key.operation} AND actor_id = ${key.actorId}::uuid
       AND scope = ${key.scope} AND intent_id = ${key.intentId}
       AND result_ref IS NULL`);
}
