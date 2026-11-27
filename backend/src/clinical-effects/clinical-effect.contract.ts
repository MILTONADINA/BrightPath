import { createHash } from 'crypto';
import { SetMetadata } from '@nestjs/common';

/**
 * FR-011 (INV-CONC-002, INV-CONC-008, INV-CONC-014): every mutating clinical
 * operation declares its effect cardinality, and its intent is bound to the
 * operation, actor, school scope and effect content by a digest.
 */
export const CLINICAL_EFFECT_CARDINALITY_KEY = 'clinical:effect-cardinality';
export const ZERO_OR_ONE = 'ZERO_OR_ONE' as const;

/** Declares the effect cardinality of a mutating clinical route or method. */
export const ClinicalEffectCardinality = (cardinality: typeof ZERO_OR_ONE) =>
  SetMetadata(CLINICAL_EFFECT_CARDINALITY_KEY, cardinality);

type Scalar = string | number | boolean | null;

/** Deterministic JSON: keys sorted, so the same effect always hashes the same. */
function canonicalJson(value: Record<string, Scalar>): string {
  const sorted = Object.keys(value)
    .sort()
    .map((k) => [k, value[k]]);
  return JSON.stringify(sorted);
}

/**
 * Digest of one mutating effect. It binds the operation name, the actor, the
 * school scope, the intent id and the effect content, so a replayed intent only
 * matches the same operation by the same actor in the same school with the same
 * content.
 */
export function effectDigest(
  operation: string,
  binding: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    intentId: string;
  },
  content: Record<string, Scalar>,
): string {
  const payload = canonicalJson({
    operation,
    tenant_id: binding.tenantId,
    organization_id: binding.organizationId,
    actor_id: binding.actorId,
    intent_id: binding.intentId,
    ...content,
  });
  return createHash('sha256').update(payload).digest('hex');
}
