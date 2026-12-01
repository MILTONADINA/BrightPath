import { createHash } from 'crypto';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';

/**
 * Confirmation binding primitive (feature-40, FR-008).
 *
 * effect_digest = SHA-256 over the canonical JSON of the exact subject id,
 * amount in minor units with an ISO 4217 currency, the effect kind and the
 * resource version the user saw. The backend recomputes it from current
 * server state inside the commit transaction; a mismatch is a stale
 * confirmation and must not commit. Clients never supply authority.
 */
export interface EffectDigestInput {
  subjectId: string;
  /** Minor units as a decimal digit string (exact; never a JS number). */
  amountMinor: string;
  currency: string;
  effectKind: string;
  resourceVersion: number;
}

const CURRENCY_PATTERN = /^[A-Z]{3}$/;
const AMOUNT_MINOR_PATTERN = /^(0|[1-9]\d*)$/;

export function computeEffectDigest(input: EffectDigestInput): string {
  if (typeof input.subjectId !== 'string' || input.subjectId.trim() === '') {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'subject_id is required',
      { fields: [{ path: 'subject_id', code: 'VALIDATION.FIELD_REQUIRED' }] },
    );
  }
  if (
    typeof input.amountMinor !== 'string' ||
    !AMOUNT_MINOR_PATTERN.test(input.amountMinor)
  ) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'amount_minor must be a non-negative integer of minor units written in digits',
      { fields: [{ path: 'amount_minor', code: 'VALIDATION.FIELD_INVALID' }] },
    );
  }
  if (
    typeof input.currency !== 'string' ||
    !CURRENCY_PATTERN.test(input.currency)
  ) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'currency must be an ISO 4217 code',
      { fields: [{ path: 'currency', code: 'VALIDATION.FIELD_INVALID' }] },
    );
  }
  if (typeof input.effectKind !== 'string' || input.effectKind.trim() === '') {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'effect_kind is required',
      { fields: [{ path: 'effect_kind', code: 'VALIDATION.FIELD_REQUIRED' }] },
    );
  }
  if (
    !Number.isSafeInteger(input.resourceVersion) ||
    input.resourceVersion < 0
  ) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'resource_version must be a non-negative safe integer',
      {
        fields: [
          { path: 'resource_version', code: 'VALIDATION.FIELD_INVALID' },
        ],
      },
    );
  }

  const canonical = canonicalJson({
    subject_id: input.subjectId,
    amount_minor: input.amountMinor,
    currency: input.currency,
    effect_kind: input.effectKind,
    resource_version: input.resourceVersion,
  });
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

/**
 * Fails closed with UX.CONFIRMATION.STALE when the confirmed digest does not
 * equal the digest recomputed from current server state. The error carries no
 * submitted or stored values.
 */
export function assertConfirmedEffectDigest(
  recomputedDigest: string,
  confirmedDigest: string | undefined | null,
): void {
  if (
    typeof confirmedDigest !== 'string' ||
    confirmedDigest !== recomputedDigest
  ) {
    throw new DomainException(
      ErrorCode.UX_CONFIRMATION_STALE,
      'This changed; review and confirm again',
    );
  }
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const entries = Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`);
  return `{${entries.join(',')}}`;
}
