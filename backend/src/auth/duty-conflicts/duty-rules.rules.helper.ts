import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { StepUpRefusal } from '../../common/errors/step-up-refusal.exception';
import { type DutyPair } from './duty-rules.types';

const logger = new Logger('DutyRules');

/** Refusals and canonical content of the duty-rule lifecycle. */
export function denied(reason: string): never {
  // Fixed reason words only: no person, school or draft id (INV-SEC-005).
  logger.warn(`duty rule change refused: ${reason}`);
  // The second-factor answer is read before the first write of every step.
  const Refusal =
    reason === 'STEP_UP_REQUIRED' ? StepUpRefusal : DomainException;
  throw new Refusal(
    ErrorCode.ACCESS_AUTHORITY_DENIED,
    'You may not change these duty rules',
    { reason },
  );
}

export function stale(reason: string): never {
  throw new DomainException(
    ErrorCode.STALE_VERSION,
    'The duty rules changed; reload and retry',
    { reason },
  );
}

export function notFound(): never {
  throw new DomainException(
    ErrorCode.RESOURCE_NOT_FOUND,
    'Duty rule draft not found',
  );
}

export function digestOf(parts: unknown[]): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

/** A stored row answers a retry only when the content is the same. */
export function replay<T extends { request_digest: string }>(
  prior: T,
  digest: string,
): T & { replayed: true } {
  if (prior.request_digest !== digest) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent was already used for a different request',
    );
  }
  return { ...prior, replayed: true };
}

/** Each unordered pair once, in a stable order. */
export function canonicalPairs(pairs: readonly DutyPair[]): DutyPair[] {
  const unique = new Map<string, DutyPair>();
  for (const pair of pairs) {
    const [operation_a, operation_b] = [
      pair.operation_a,
      pair.operation_b,
    ].sort();
    if (operation_a === operation_b) {
      throw new DomainException(
        ErrorCode.VALIDATION_FAILED,
        'A duty cannot conflict with itself',
      );
    }
    unique.set(`${operation_a} ${operation_b}`, { operation_a, operation_b });
  }
  return [...unique.keys()].sort().map((key) => unique.get(key) as DutyPair);
}
