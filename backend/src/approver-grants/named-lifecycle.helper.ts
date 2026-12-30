import { createHash } from 'crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Shared parts of the school lifecycles that one named person drafts and a
 * different named person publishes or ends.
 */
export type NamedLifecycleActor = { tenantId: string; actorId: string };

export function intentDigest(operation: string, body: object): string {
  const entries = Object.entries(body)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return createHash('sha256')
    .update(JSON.stringify([operation, entries]))
    .digest('hex');
}

/** The stored effect of this intent, or a refusal if the body differs. */
export function replayed<T extends { request_digest: string }>(
  row: T | null,
  digest: string,
): T | null {
  if (row && row.request_digest !== digest)
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent was already used for a different request.',
    );
  return row;
}

export function recordNotFound(): DomainException {
  return new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Record not found');
}

export function staleVersion(): DomainException {
  return new DomainException(
    ErrorCode.STALE_VERSION,
    'The record changed since it was drafted or is already ended.',
  );
}

export function keysetPage<T extends { id: string }>(rows: T[], limit: number) {
  const data = rows.slice(0, limit);
  const next = rows.length > limit ? data[data.length - 1].id : null;
  return { data, meta: { limit, next_cursor: next } };
}
