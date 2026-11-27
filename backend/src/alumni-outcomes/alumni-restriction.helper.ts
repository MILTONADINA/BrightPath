import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { recordAlumniOutcomesSignal } from './alumni-outcomes-scope.helper';

/**
 * FR-015 / US-49.6. Denials, restriction propagation, indeterminate money and
 * restore rules shared by every enabled alumni journey.
 */

/**
 * Wrong scope, revoked access and a nonexistent person answer the SAME
 * response, so a denial reveals no person's presence. The signal carries a
 * bounded reason only.
 */
export function denyWithoutPresence(reason: string): never {
  recordAlumniOutcomesSignal('alumni_access_denied_total', reason);
  throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found.');
}

/** Every surface a restriction must reach (FR-015). */
export const RESTRICTION_SURFACES = [
  'LOOKUP',
  'COUNT',
  'EXPORT',
  'CACHE',
  'QUEUED_COMMUNICATION',
] as const;
export type RestrictionSurface = (typeof RESTRICTION_SURFACES)[number];

export interface RestrictionPropagation {
  subject_digest: string;
  surfaces: RestrictionSurface[];
  reverify_identity: boolean;
}

/**
 * An identity, disclosure or inference denial propagates to every surface
 * and asks for identity reverification; propagation is never partial.
 */
export function restrictionPropagation(
  subjectDigest: string,
  kind: 'IDENTITY' | 'DISCLOSURE' | 'INFERENCE',
): RestrictionPropagation {
  recordAlumniOutcomesSignal('alumni_restriction_propagated_total', kind);
  return {
    subject_digest: subjectDigest,
    surfaces: [...RESTRICTION_SURFACES],
    reverify_identity: kind === 'IDENTITY',
  };
}

/** True when the propagation reaches every surface. */
export function propagationComplete(p: RestrictionPropagation): boolean {
  return RESTRICTION_SURFACES.every((s) => p.surfaces.includes(s));
}

export type SettlementOutcome =
  | { state: 'SETTLED'; operation_id: string }
  | { state: 'INDETERMINATE'; operation_id: string; reconciliation_ref: string }
  | { state: 'CONFLICT'; retained_operation_id: string };

/**
 * A lost provider response or a capacity/settlement conflict keeps ONE
 * authorized reservation or exact-money operation with an explicit state.
 * A retry while INDETERMINATE reconciles the original identity; it never
 * creates a second charge or a second attendance.
 */
export function nextSettlementStep(
  existing: SettlementOutcome | null,
): 'CREATE' | 'RECONCILE_ORIGINAL' | 'RETURN_EXISTING' {
  if (!existing) return 'CREATE';
  if (existing.state === 'INDETERMINATE') return 'RECONCILE_ORIGINAL';
  return 'RETURN_EXISTING';
}

export interface GrantSnapshot {
  grant_id: string;
  revoked_at: Date | null;
}

/**
 * Restore never resurrects a revoked grant: a grant revoked now stays revoked
 * whatever the backup says. Unsynced bytes are never claimed recovered.
 */
export function restoreGrants(
  backup: readonly GrantSnapshot[],
  currentlyRevoked: ReadonlySet<string>,
): GrantSnapshot[] {
  const restored = backup.filter(
    (g) => g.revoked_at === null && !currentlyRevoked.has(g.grant_id),
  );
  const dropped = backup.length - restored.length;
  if (dropped > 0) {
    recordAlumniOutcomesSignal(
      'alumni_restore_discrepancy_total',
      'revoked_grant',
    );
  }
  return restored;
}

export function unsyncedBytesRecoverable(): false {
  return false;
}

/**
 * FR-014 ABUSIVE_POSTING_AND_MODERATION_APPEAL / BP-BLUEPRINT-0733-AC-001:
 * an abusive posting is held, not erased. Unsafe disclosure stays unavailable
 * on every restriction surface, the lawful history is retained and the
 * minimum appeal stays open. No alumni posting journey is enabled, so this is
 * the containment rule a future journey must satisfy, not an activation.
 */
export interface ModerationHold {
  subject_digest: string;
  visible: false;
  surfaces: RestrictionSurface[];
  history_retained: true;
  appeal_open: true;
}

export function holdForModeration(subjectDigest: string): ModerationHold {
  recordAlumniOutcomesSignal('alumni_moderation_hold_total', 'abusive_posting');
  return {
    subject_digest: subjectDigest,
    visible: false,
    surfaces: [...RESTRICTION_SURFACES],
    history_retained: true,
    appeal_open: true,
  };
}

export interface AppealResolution {
  visible: boolean;
  history_retained: true;
  revalidation_required: boolean;
  appeal_open: boolean;
}

/**
 * Only an authorized reviewer resolves an appeal. An unauthorized decision
 * changes nothing and is signalled as a moderation discrepancy. A reversal
 * restores nothing by itself: the posting must be revalidated before it is
 * shown again. History is retained whatever the outcome.
 */
export function resolveModerationAppeal(
  hold: ModerationHold,
  decision: 'UPHELD' | 'REVERSED',
  reviewerAuthorized: boolean,
): AppealResolution {
  void hold;
  if (!reviewerAuthorized) {
    recordAlumniOutcomesSignal(
      'alumni_moderation_discrepancy_total',
      'unauthorized_appeal',
    );
    return {
      visible: false,
      history_retained: true,
      revalidation_required: false,
      appeal_open: true,
    };
  }
  return {
    visible: false,
    history_retained: true,
    revalidation_required: decision === 'REVERSED',
    appeal_open: false,
  };
}
