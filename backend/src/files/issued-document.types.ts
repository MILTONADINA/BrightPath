import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** Issuance states (FR-010): generation, verification and issuance are distinct. */
export const ISSUANCE_STATES = [
  'REQUESTED',
  'SOURCE_FROZEN',
  'GENERATING',
  'VERIFIED',
  'ISSUED',
  'CONFLICT',
  'FAILED',
] as const;
export type IssuanceState = (typeof ISSUANCE_STATES)[number];

/**
 * Allowed transitions. FAILED -> GENERATING and GENERATING -> GENERATING
 * (stale claim) retry the SAME frozen generation; nothing reaches ISSUED
 * except through VERIFIED. ISSUED and CONFLICT are terminal: a correction is
 * a new linked row (supersedes_id), never an edit.
 */
const TRANSITIONS: Readonly<Record<IssuanceState, readonly IssuanceState[]>> = {
  REQUESTED: ['SOURCE_FROZEN', 'FAILED'],
  SOURCE_FROZEN: ['GENERATING', 'CONFLICT', 'FAILED'],
  GENERATING: ['GENERATING', 'VERIFIED', 'CONFLICT', 'FAILED'],
  VERIFIED: ['ISSUED', 'CONFLICT'],
  ISSUED: [],
  CONFLICT: [],
  FAILED: ['GENERATING'],
};

/**
 * Provisional stuck threshold for SOURCE_FROZEN/GENERATING (spec Observability,
 * 1,800 s, provisional until LB-33). A GENERATING claim older than this may be
 * retried as the same frozen generation.
 */
export const ISSUANCE_STALE_SECONDS = 1800;

export function isIssuanceState(value: unknown): value is IssuanceState {
  return (
    typeof value === 'string' &&
    (ISSUANCE_STATES as readonly string[]).includes(value)
  );
}

export function canTransitionIssuance(
  from: IssuanceState,
  to: IssuanceState,
): boolean {
  return TRANSITIONS[from].includes(to);
}

export function assertIssuanceTransition(
  from: string,
  to: IssuanceState,
): void {
  if (!isIssuanceState(from) || !canTransitionIssuance(from, to)) {
    throw new DomainException(
      ErrorCode.DOCUMENT_STATE_INVALID,
      'The document is not in a state that permits this step.',
      { from: isIssuanceState(from) ? from : 'UNKNOWN', to },
    );
  }
}

export function issuanceAgeSeconds(
  stateChangedAt: Date,
  now: Date = new Date(),
): number {
  return Math.max(
    0,
    Math.floor((now.getTime() - stateChangedAt.getTime()) / 1000),
  );
}

/** The age signal: an in-flight generation older than the threshold is stuck. */
export function isIssuanceStuck(
  state: string,
  stateChangedAt: Date,
  now: Date = new Date(),
): boolean {
  return (
    (state === 'SOURCE_FROZEN' || state === 'GENERATING') &&
    issuanceAgeSeconds(stateChangedAt, now) > ISSUANCE_STALE_SECONDS
  );
}

/** A retry may resume only the same frozen generation (source digest bound). */
export function canRetryFrozenGeneration(
  row: { state: string; source_digest: string | null; state_changed_at: Date },
  now: Date = new Date(),
): boolean {
  if (!row.source_digest) return false;
  if (row.state === 'SOURCE_FROZEN' || row.state === 'FAILED') return true;
  return (
    row.state === 'GENERATING' &&
    isIssuanceStuck(row.state, row.state_changed_at, now)
  );
}
