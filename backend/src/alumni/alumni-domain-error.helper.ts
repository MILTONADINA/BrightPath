/**
 * The alumni refusal and request digest, apart from the audited operation
 * helpers so that a list read can use them without reaching AuditService.
 */
import { createHash } from 'crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

const NEUTRAL_MESSAGE: Partial<Record<ErrorCode, string>> = {
  [ErrorCode.ALUMNI_INVITATION_EXPIRED]:
    'This invitation can no longer be used. Ask the school to send a new one.',
  [ErrorCode.ALUMNI_INVITATION_REPLAYED]:
    'This invitation can no longer be used. Ask the school to send a new one.',
  [ErrorCode.ALUMNI_CONTRIBUTION_ACTOR_CONFLICTED]:
    'Another reviewer must accept this offer.',
};

export function domainError(code: ErrorCode): DomainException {
  return new DomainException(
    code,
    NEUTRAL_MESSAGE[code] ?? 'The operation was refused.',
  );
}

/** Stable sha-256 digest of a request body (keys sorted, bigint as string). */
export function requestDigest(value: unknown): string {
  const normalise = (v: unknown): unknown => {
    if (typeof v === 'bigint') return v.toString();
    if (Array.isArray(v)) return v.map(normalise);
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      return Object.fromEntries(
        Object.keys(v as Record<string, unknown>)
          .sort()
          .map((k) => [k, normalise((v as Record<string, unknown>)[k])]),
      );
    }
    return v;
  };
  return createHash('sha256')
    .update(JSON.stringify(normalise(value)))
    .digest('hex');
}
