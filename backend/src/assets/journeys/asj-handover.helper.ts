import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * Feature 58 assignment and handover policy (FR-003, FR-004). Pure functions.
 *
 * Assignment is request -> capability and current-custody validation ->
 * reservation -> approval -> idempotent handover -> recipient acknowledgement
 * -> projection. The compare-and-set is on the asset's custody version, never
 * on the mutable `assigned_to` projection.
 */

/** O-58-2 (DECIDED-PENDING-EVIDENCE): 24 h unless the enabling profile sets another. */
export const DEFAULT_HANDOVER_EXPIRY_MS = 24 * 60 * 60 * 1000;

/** One active reservation per asset (partial unique index in SQL). */
export const ACTIVE_RESERVATION_STATES = [
  'RESERVED',
  'HANDED_OVER',
  'ACKNOWLEDGED',
] as const;
export type ReservationState =
  'RESERVED' | 'HANDED_OVER' | 'ACKNOWLEDGED' | 'RELEASED' | 'EXPIRED';
export type HandoverState =
  'AWAITING_ACK' | 'ACKNOWLEDGED' | 'EXPIRED' | 'CONFLICT';

/** Asset statuses from which no reservation may start. */
export const UNASSIGNABLE_STATUSES = Object.freeze([
  'disposed',
  'lost',
  'out_of_service',
]);

export interface CustodySnapshot {
  custody_version: number;
  status: string | null;
}

/** Current-custody validation before a reservation (409 STALE_CUSTODY). */
export function assertReservable(
  asset: CustodySnapshot,
  baseCustodyVersion: number,
  outOfService: boolean,
): void {
  if (
    outOfService ||
    (asset.status !== null && UNASSIGNABLE_STATUSES.includes(asset.status))
  ) {
    throw new DomainException(
      ErrorCode.ASSET_TRANSITION_INVALID,
      'The asset is not available for assignment.',
    );
  }
  if (asset.custody_version !== baseCustodyVersion) {
    throw staleCustody(asset.custody_version);
  }
}

export function staleCustody(currentVersion?: number): DomainException {
  return new DomainException(
    ErrorCode.ASSET_STALE_CUSTODY,
    'The custody version has changed; reload and retry.',
    currentVersion === undefined ? undefined : { currentVersion },
  );
}

/** A second active reservation is rejected by the partial unique index. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: string }).code === 'P2002'
  );
}

export function handoverExpiry(
  now: Date,
  expiryMs = DEFAULT_HANDOVER_EXPIRY_MS,
): Date {
  return new Date(now.getTime() + expiryMs);
}

export type AckDecision =
  { kind: 'ACKNOWLEDGE' } | { kind: 'REPLAY' } | { kind: 'EXPIRE' };

/**
 * Only the named recipient acknowledges. A retried acknowledgement replays;
 * an acknowledgement after expiry reconciles the handover to EXPIRED.
 */
export function decideAcknowledgement(
  handover: { recipient_id: string; state: string; expires_at: Date },
  actorId: string,
  now: Date,
): AckDecision {
  if (handover.recipient_id !== actorId) {
    throw new DomainException(
      ErrorCode.ASSET_HANDOVER_NOT_RECIPIENT,
      'Only the named recipient can acknowledge this handover.',
    );
  }
  if (handover.state === 'ACKNOWLEDGED') return { kind: 'REPLAY' };
  if (
    handover.state === 'EXPIRED' ||
    now.getTime() > handover.expires_at.getTime()
  ) {
    return { kind: 'EXPIRE' };
  }
  if (handover.state !== 'AWAITING_ACK') {
    throw new DomainException(
      ErrorCode.ASSET_HANDOVER_CONFLICT,
      'This handover is in conflict and needs reconciliation.',
    );
  }
  return { kind: 'ACKNOWLEDGE' };
}

/** Same handover id must name the same reservation, otherwise conflict. */
export function assertSameHandover(
  existing: { reservation_id: string } | null,
  reservationId: string,
): boolean {
  if (!existing) return false;
  if (existing.reservation_id !== reservationId) {
    throw new DomainException(
      ErrorCode.ASSET_HANDOVER_CONFLICT,
      'This handover id already names a different reservation.',
    );
  }
  return true;
}

export type TransitionKind = 'REVOKE' | 'LOST' | 'RETURN' | 'REASSIGN';
export type TransitionOutcome = 'APPLIED' | 'PENDING' | 'CONFLICT';

export interface TransitionContext {
  kind: TransitionKind;
  baseCustodyVersion: number;
  currentCustodyVersion: number;
  /** State of the asset's latest reservation, or null when none is active. */
  reservationState: ReservationState | null;
  toHolderId?: string | null;
}

/**
 * FR-004: every revocation, loss, return and reassignment appends a row.
 * A stale base version appends CONFLICT; a handover still awaiting
 * acknowledgement appends PENDING and changes nothing.
 */
export function decideTransition(ctx: TransitionContext): TransitionOutcome {
  if (ctx.kind === 'REASSIGN' && !ctx.toHolderId) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'Reassignment names the new holder.',
    );
  }
  if (ctx.baseCustodyVersion !== ctx.currentCustodyVersion) return 'CONFLICT';
  if (
    ctx.reservationState === 'HANDED_OVER' ||
    ctx.reservationState === 'RESERVED'
  ) {
    return 'PENDING';
  }
  if (ctx.reservationState !== 'ACKNOWLEDGED') {
    throw new DomainException(
      ErrorCode.ASSET_TRANSITION_INVALID,
      'The asset has no acknowledged assignment to change.',
    );
  }
  return 'APPLIED';
}

/** Projection status after an applied transition. */
export function statusAfterTransition(kind: TransitionKind): string | null {
  return kind === 'LOST' ? 'lost' : null;
}
