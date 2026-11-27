/**
 * Feature 40 FR-008 (BP-UX-EFFECT-CONFIRMATION-001) and FR-003/FR-004
 * (BP-UX-ATTENDANCE-RESEARCH-001): the confirmed effect digest is part of the
 * idempotency semantic request digest.
 *
 * Spec, API Requirements, "Confirmation binding mechanism": the mutation DTO
 * carries `confirmed_effect_digest`; "the digest is also part of the
 * idempotency semantic digest, so a replay under the same `Idempotency-Key`
 * with a different confirmed digest is a conflict, not a replay."
 *
 * The shared IdempotencyInterceptor already fingerprints the whole body. This
 * helper names the confirmation facet explicitly, so the binding survives any
 * future narrowing of the body fingerprint and is visible in the semantic
 * input rather than implied by it.
 *
 * Compatibility: a request whose body carries NO `confirmed_effect_digest`
 * produces the exact `{ body, query, params }` input the interceptor used
 * before this change. Stored v2 PENDING/COMPLETED envelopes for such requests
 * therefore keep matching byte-for-byte; a live retry after deploy is never
 * turned into a false IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.
 *
 * Interceptors run BEFORE validation pipes, so the value is the raw client
 * value. It is bound exactly as sent (no trimming, no case folding): two
 * spellings of a digest are two requests. The service's in-transaction
 * `assertConfirmationFresh` remains the only authority check; this facet only
 * prevents a stale confirmation from being served as a replay.
 *
 * Pure: no Prisma, no clock, no Nest.
 */

/** The DTO field named by the spec (UxConfirmedEffectDto). */
export const CONFIRMED_EFFECT_DIGEST_FIELD = 'confirmed_effect_digest';

/** Namespace of the confirmation facet inside the semantic request input. */
export const CONFIRMED_EFFECT_FACET = 'confirmed_effect';

/** The facet folded into the semantic request input. */
export interface ConfirmedEffectFacet {
  /** Facet version; bump only together with a stored-envelope migration. */
  v: 1;
  /** The raw `confirmed_effect_digest` exactly as the client sent it. */
  confirmed_effect_digest: unknown;
}

export interface SemanticRequestInput {
  body: unknown;
  query: unknown;
  params: unknown;
  confirmed_effect?: ConfirmedEffectFacet;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !Buffer.isBuffer(value)
  );
}

/**
 * Returns the confirmation facet when the top-level body declares the field
 * as an OWN property (an explicit `null` counts: it is a declared, empty
 * confirmation and must not collide with an absent one), otherwise undefined.
 */
export function confirmedEffectFacetOf(
  body: unknown,
): ConfirmedEffectFacet | undefined {
  if (!isPlainRecord(body)) return undefined;
  if (
    !Object.prototype.hasOwnProperty.call(body, CONFIRMED_EFFECT_DIGEST_FIELD)
  ) {
    return undefined;
  }
  return { v: 1, confirmed_effect_digest: body[CONFIRMED_EFFECT_DIGEST_FIELD] };
}

/**
 * The semantic request input the IdempotencyInterceptor fingerprints under
 * `brightpath-idempotency-request-v2`. Headers, cookies, IP, user agent and
 * tracing data stay excluded (transport metadata, not mutation inputs).
 */
export function semanticRequestInput(
  body: unknown,
  query: unknown,
  params: unknown,
): SemanticRequestInput {
  const facet = confirmedEffectFacetOf(body);
  if (facet === undefined) return { body, query, params };
  return { body, query, params, [CONFIRMED_EFFECT_FACET]: facet };
}
