import { createHash } from 'node:crypto';
import {
  ok,
  refuse,
  type Verdict,
} from '../common/graph-academic-structure-policy-helper';

/**
 * BPA-ACADEMIC-STRUCTURE FR-005 (INV-CONC-008): pure idempotency rules for effectful
 * policy and definition mutations. The Idempotency-Key is bound to the effect-defining
 * digest of the request, so a retry with the same key and body replays the stored
 * response, and the same key with a different body is refused. No I/O here.
 */

export const EFFECT_OPERATIONS = [
  'ASSESSMENT_POLICY_PUBLISH',
  'ASSESSMENT_POLICY_SUPERSEDE',
  'ASSESSMENT_DEFINE',
  'ASSESSMENT_CHANGE',
] as const;

export type EffectOperation = (typeof EFFECT_OPERATIONS)[number];

/** Deterministic JSON: object keys sorted, undefined dropped, so equal bodies hash equally. */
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
 * SHA-256 over the operation, the target id (null for publish) and the request body after
 * JSON normalisation. Any field that changes the effect changes the digest. The body carries
 * intent_id, so the Idempotency-Key is bound to both intent_id and the semantic fields (FR-005).
 */
export function effectDigest(
  operation: EffectOperation,
  targetId: string | null,
  body: unknown,
): string {
  return semanticDigest(operation, targetId, body);
}

/**
 * The same canonical digest for any named operation (also used to echo the digest of an
 * authored intent that was refused, academic-stale-refusal.helper.ts). No I/O.
 */
export function semanticDigest(
  operation: string,
  targetId: string | null,
  body: unknown,
): string {
  const normalised = JSON.parse(JSON.stringify(body ?? null)) as unknown;
  const payload = JSON.stringify(
    canonical({ operation, target_id: targetId, body: normalised }),
  );
  return createHash('sha256').update(payload, 'utf8').digest('hex');
}

export type StoredEffectIntent = {
  effect_digest: string;
  response: unknown;
};

export type EffectIntentDecision =
  { kind: 'NEW' } | { kind: 'REPLAY'; response: Record<string, unknown> };

/**
 * No stored intent: the effect may run. Same digest: replay the stored response with no new
 * effect. Different digest: the key was reused for a different request, so refuse.
 */
export function resolveEffectIntent(
  stored: StoredEffectIntent | null,
  digest: string,
): Verdict<EffectIntentDecision> {
  if (!stored) return ok({ kind: 'NEW' });
  if (stored.effect_digest !== digest) return refuse('IDEMPOTENCY_KEY_REUSED');
  return ok({
    kind: 'REPLAY',
    response: stored.response as Record<string, unknown>,
  });
}
