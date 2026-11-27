import { createHash } from 'crypto';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { isSupportedCurrencyCode } from '../iso-currency';

/**
 * Feature 40 FR-008 (BP-UX-EFFECT-CONFIRMATION-001): confirmation binding.
 *
 * A high-impact operation exposes a read-only preview that returns
 * `effect_digest` = SHA-256 over the canonical JSON of the exact subject id,
 * amount in minor units with ISO 4217 currency, effect kind and the resource
 * version shown to the user. The mutation carries `confirmed_effect_digest`;
 * inside the commit transaction, AFTER a fresh authorization re-check, the
 * service recomputes the digest from current server state and refuses with
 * 409 UX.CONFIRMATION.STALE (no effect) on mismatch.
 *
 * A local biometric or modal label never substitutes for this server check:
 * the only input that can satisfy it is a digest equal to the recomputed one
 * plus an in-transaction authority re-check the caller attests to.
 *
 * Pure: no Prisma, no clock. Callers gather the facts under explicit tenant and
 * school predicates.
 */

export interface UxEffectSubject {
  /** Exact subject id (invoice, payment, grade sheet, learner...). */
  subject_id: string;
  /** Integer minor units as a decimal string, or null for non-money effects. */
  amount_minor: string | null;
  /** ISO 4217 code when amount_minor is set; null otherwise. */
  currency: string | null;
  /** Effect kind, e.g. `PAYMENT.RECORD`, `INVOICE.VOID`. */
  effect_kind: string;
  /** Resource version (updated_at ISO string or row version) shown to the user. */
  resource_version: string;
}

const MINOR_UNITS = /^-?(0|[1-9][0-9]{0,30})$/;
const DIGEST = /^[a-f0-9]{64}$/;

export function assertWellFormedSubject(s: UxEffectSubject): void {
  if (!s.subject_id || !s.effect_kind || !s.resource_version) {
    throw new TypeError(
      'Effect subject needs subject_id, effect_kind and resource_version',
    );
  }
  if ((s.amount_minor === null) !== (s.currency === null)) {
    throw new TypeError(
      'amount_minor and currency are set together or not at all',
    );
  }
  if (s.amount_minor !== null && !MINOR_UNITS.test(s.amount_minor)) {
    throw new TypeError(
      'amount_minor must be an integer string in minor units',
    );
  }
  if (s.currency !== null && !isSupportedCurrencyCode(s.currency)) {
    throw new TypeError('currency must be a supported ISO 4217 code');
  }
}

/** Canonical JSON: fixed key order, no whitespace, explicit nulls. */
export function canonicalEffectJson(s: UxEffectSubject): string {
  assertWellFormedSubject(s);
  return JSON.stringify({
    amount_minor: s.amount_minor,
    currency: s.currency,
    effect_kind: s.effect_kind,
    resource_version: s.resource_version,
    subject_id: s.subject_id,
  });
}

export function computeEffectDigest(s: UxEffectSubject): string {
  return createHash('sha256').update(canonicalEffectJson(s)).digest('hex');
}

/** Sources that may express user intent but never carry backend authority. */
export const UX_NON_AUTHORITATIVE_CONFIRMATION_SOURCES = [
  'LOCAL_BIOMETRIC',
  'MODAL_LABEL',
  'DEVICE_PIN',
  'CLIENT_FLAG',
] as const;

export function confirmationSourceGrantsAuthority(source: string): boolean {
  // No client-side source grants authority; only the server digest check does.
  void source;
  return false;
}

export interface UxConfirmationCheck {
  confirmed_effect_digest: string | undefined | null;
  /** Subject recomputed from CURRENT server state inside the transaction. */
  current: UxEffectSubject;
  /**
   * The caller re-ran its authorization predicate inside the same transaction.
   * Typed as the literal `true` so a stale or skipped check cannot compile in.
   */
  authority_rechecked_in_transaction: true;
}

/**
 * Throws DomainException(UX_CONFIRMATION_STALE) unless the confirmed digest
 * equals the digest of current server state. Comparison is constant-time.
 */
export function assertConfirmationFresh(check: UxConfirmationCheck): string {
  if (check.authority_rechecked_in_transaction !== true) {
    throw new DomainException(
      ErrorCode.UX_CONFIRMATION_STALE,
      'This changed. Review it and confirm again.',
    );
  }
  const expected = computeEffectDigest(check.current);
  const given = check.confirmed_effect_digest ?? '';
  if (!DIGEST.test(given) || !constantTimeEqual(given, expected)) {
    throw new DomainException(
      ErrorCode.UX_CONFIRMATION_STALE,
      'This changed. Review it and confirm again.',
    );
  }
  return expected;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1)
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Idempotency semantic input: the confirmed digest is part of the semantic
 * digest, so a replay under the same Idempotency-Key with a different
 * confirmed digest is a conflict (IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
 * never a replay. The shared IdempotencyInterceptor folds a body
 * `confirmed_effect_digest` into its semantic request input as an explicit
 * facet (interceptors/idempotency-effect-digest.helper.ts); this helper names
 * the same facet for operations that build a narrower durable claim.
 */
export function confirmationSemanticInput(
  operationId: string,
  confirmedEffectDigest: string,
): { operation_id: string; confirmed_effect_digest: string } {
  return {
    operation_id: operationId,
    confirmed_effect_digest: confirmedEffectDigest,
  };
}

/**
 * Exact-literal destructive check (e.g. type the learner's admission number).
 * Unicode-normalised; no trimming or case folding, so near-misses fail. The
 * UI facet (keyboard reachability) lives in the portal; this is the verdict.
 */
export function exactLiteralConfirmed(
  expected: string,
  typed: string,
): boolean {
  if (typeof expected !== 'string' || expected.length === 0) return false;
  if (typeof typed !== 'string') return false;
  return expected.normalize('NFC') === typed.normalize('NFC');
}
