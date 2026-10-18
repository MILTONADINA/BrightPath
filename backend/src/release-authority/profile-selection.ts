import { type ActivationState, isSelectableState } from './activation-state';
import type { AdmittedManifest } from './profile-manifest';

/**
 * INV-AUTHZ-032 / ADR-007 §6 — deterministic manifest selection from trusted
 * server context only. Each manifest is a complete profile, never a delta:
 *
 *   1. the one STAGED manifest whose cohort exactly matches the durable
 *      cohort assignment (identifier and revision);
 *   2. otherwise the one cohort-free ENABLED manifest;
 *   3. otherwise, or on any tie at either tier, deny.
 *
 * The context type carries no request field, so a header, query parameter,
 * token claim or payload has nowhere to enter.
 */
export interface ActivationRecord {
  readonly manifest: AdmittedManifest;
  readonly state: ActivationState;
  readonly generation: number;
}

export interface SelectionContext {
  /** Durable, server-owned cohort assignment for the resolved scope, if any. */
  readonly cohort: {
    readonly cohortId: string;
    readonly revision: number;
  } | null;
  readonly now: Date;
}

export type Selection =
  | { readonly kind: 'SELECTED'; readonly record: ActivationRecord }
  | { readonly kind: 'NONE' }
  | { readonly kind: 'AMBIGUOUS' };

function live(record: ActivationRecord, now: Date): boolean {
  return (
    isSelectableState(record.state) &&
    now >= record.manifest.effectiveFrom &&
    now < record.manifest.expiresAt
  );
}

function single(candidates: ActivationRecord[]): Selection | null {
  if (candidates.length === 1)
    return { kind: 'SELECTED', record: candidates[0] };
  return candidates.length > 1 ? { kind: 'AMBIGUOUS' } : null;
}

export function selectManifest(
  records: readonly ActivationRecord[],
  context: SelectionContext,
): Selection {
  const current = records.filter((record) => live(record, context.now));
  const cohort = context.cohort;
  if (cohort) {
    const staged = single(
      current.filter(
        (record) =>
          record.state === 'STAGED' &&
          record.manifest.selector.kind === 'COHORT' &&
          record.manifest.selector.cohortId === cohort.cohortId &&
          record.manifest.selector.revision === cohort.revision,
      ),
    );
    if (staged) return staged;
  }
  return (
    single(
      current.filter(
        (record) =>
          record.state === 'ENABLED' &&
          record.manifest.selector.kind === 'COHORT_FREE',
      ),
    ) ?? { kind: 'NONE' }
  );
}

/** True while any staged manifest is live: unscoped context cannot decide. */
export function hasLiveStagedManifest(
  records: readonly ActivationRecord[],
  now: Date,
): boolean {
  return records.some(
    (record) => record.state === 'STAGED' && live(record, now),
  );
}
