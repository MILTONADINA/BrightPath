/**
 * Feature 41 FR-005 (BP-UX-STATE-MODEL-001): list read to view state.
 *
 * A failed read, or a read without completeness metadata, or a read whose
 * completeness says it is not complete, is `error` with re-read, never
 * `empty`. A 200 with an empty array from a silently failed scoped query is a
 * contract violation and must not read as "No records yet".
 *
 * Stricter than the backend viewStateForList, which returns `current` for a
 * non-empty incomplete page: the portal treats any incomplete scoped read as
 * an error so a partial result is never presented as the whole truth.
 *
 * A failed read that carries a registered side-state code (revoked, disabled,
 * sign-in, update, provider) renders that side state, so a revoked list load
 * locks rather than showing a generic error.
 */
import { outcomeFromCode, type UxOutcome } from './outcomeFromCode';
import { viewDescriptor } from './viewState';

/** Completeness metadata a list endpoint returns alongside its page. */
export interface ListCompleteness {
  complete: boolean;
}

export interface ListReadResult {
  /** Whether a platform response arrived and was a success. */
  ok: boolean;
  /** Number of items on the page; absence is never read as zero. */
  itemCount?: number | null;
  /** Completeness metadata; absent on a scoped-read failure. */
  completeness?: ListCompleteness | null;
  /** Registered `code` of a failed read, when one was returned. */
  code?: string | null;
}

/** Inputs that describe a list query that has not settled yet. */
export interface ListQueryPhase {
  /** No request has been issued for this view (e.g. filters not chosen). */
  requested: boolean;
  /** A request is in flight and no result has settled. */
  pending: boolean;
}

/** Map a settled list read to the descriptor the view renders. */
export function viewStateFromList(result: ListReadResult): UxOutcome {
  if (!result.ok) {
    // By code only; an unknown or missing code is a re-readable error.
    return outcomeFromCode(result.code, 'read');
  }
  const completeness = result.completeness;
  if (!completeness || typeof completeness.complete !== 'boolean') {
    return { ...viewDescriptor('error'), outcome: 'unknown' };
  }
  if (!completeness.complete) {
    return { ...viewDescriptor('error'), outcome: 'unknown' };
  }
  const count = result.itemCount;
  if (typeof count !== 'number' || !Number.isFinite(count) || count < 0) {
    return { ...viewDescriptor('error'), outcome: 'unknown' };
  }
  if (count === 0) return { ...viewDescriptor('empty'), outcome: 'empty' };
  return { ...viewDescriptor('current'), outcome: 'current' };
}

/**
 * Full list lifecycle: not requested, loading, then the settled mapping.
 * Pass `result` only once the request settled.
 */
export function viewStateForListQuery(
  phase: ListQueryPhase,
  result?: ListReadResult | null,
): UxOutcome {
  if (!phase.requested) return { ...viewDescriptor('not_requested'), outcome: 'unknown' };
  if (phase.pending || !result) return { ...viewDescriptor('loading'), outcome: 'unknown' };
  return viewStateFromList(result);
}
