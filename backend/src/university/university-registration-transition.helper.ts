import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { WiredTransitionKind } from './university-registration-transition-write.helper';
import { lateOverrideResultOf } from './university-registration-late-override.helper';
import type { TransitionLoadConsequence } from './university-registration-transition-checks.helper';
import type {
  RegistrationSeat,
  RegistrationSeatStatus,
  RegistrationTransitionRefusal,
} from '../academic/tertiary-registration.helper';

/**
 * FR-009 / BP-BLUEPRINT-0508-001: shared pure and read-only pieces of the
 * registration transition path and the registration commit path.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The membership version counts every committed aggregate and every applied
 * transition for one learner, year and semester. A commit and a transition
 * both advance it, so a stale base is refused whichever path wrote last.
 */
export async function membershipVersion(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentId: string,
  academicYearId: string,
  semester: number,
  /** The learner's school; when given, every count also carries the school predicate. */
  organizationId?: string,
): Promise<number> {
  const where = {
    tenant_id: tenantId,
    ...(organizationId ? { organization_id: organizationId } : {}),
    student_id: studentId,
    academic_year_id: academicYearId,
    semester,
  };
  const [aggregates, transitions] = await Promise.all([
    tx.tertiary_registration_aggregates.count({ where }),
    tx.tertiary_registration_transitions.count({ where }),
  ]);
  return aggregates + transitions;
}

/**
 * The add/drop window is the semester's registration_start through its
 * add_drop_deadline, both inclusive, on the UTC calendar. The school timezone is
 * not modelled on semesters yet (open question in the spec report).
 */
export function isRegistrationWindowOpen(
  semester: { registration_start: Date; add_drop_deadline: Date },
  now: Date,
): boolean {
  const endExclusive = semester.add_drop_deadline.getTime() + DAY_MS;
  return (
    now.getTime() >= semester.registration_start.getTime() &&
    now.getTime() < endExclusive
  );
}

/** Maps a pure refusal reason to the HTTP error that carries its stable code. */
export function transitionRefusalError(
  reason: RegistrationTransitionRefusal,
): Error {
  switch (reason) {
    case 'wrong_authority':
      return new ForbiddenException({
        code: 'REGISTRATION_TRANSITION_UNAUTHORISED',
        message: 'Your role may not perform this registration transition',
      });
    case 'stale_base':
      return new ConflictException({
        code: 'STALE_REGISTRATION_BASE',
        message: 'Registration changed since it was validated',
      });
    case 'window_closed':
      return new UnprocessableEntityException({
        code: 'REGISTRATION_WINDOW_CLOSED',
        message: 'The registration window for this semester is closed',
      });
    case 'capacity_changed':
      return new ConflictException({
        code: 'REGISTRATION_CAPACITY_CHANGED',
        message: 'Course capacity changed; re-read the offering and retry',
      });
    case 'capacity_full':
      return new ConflictException({
        code: 'REGISTRATION_CAPACITY_FULL',
        message: 'The target course has no free seat; nothing was changed',
      });
    case 'already_enrolled':
      return new ConflictException({
        code: 'REGISTRATION_ALREADY_RESERVED',
        message: 'The learner already holds a seat in this offering',
      });
    case 'seat_not_held':
      return new UnprocessableEntityException({
        code: 'REGISTRATION_SEAT_NOT_HELD',
        message: 'The learner does not hold an enrolled seat in this offering',
      });
    case 'invalid_target':
      return new UnprocessableEntityException({
        code: 'REGISTRATION_INVALID_TARGET',
        message:
          'The target offering is missing or equals the offering given up',
      });
  }
}

/**
 * Builds the seat ledger of one learner from reservation rows. A row that is
 * still reserved is an enrolled seat; dropped and withdrawn rows stay as history.
 */
export function seatsFromReservations(
  rows: readonly { offering_id: string; outcome: string }[],
): RegistrationSeat[] {
  return rows.map((row) => ({
    offeringId: row.offering_id,
    status: seatStatusOf(row.outcome),
    graded: false,
  }));
}

function seatStatusOf(outcome: string): RegistrationSeatStatus {
  if (outcome === 'reserved') return 'enrolled';
  return outcome === 'withdrawn' ? 'withdrawn' : 'dropped';
}

export interface RegistrationTransitionResult {
  status: 'applied' | 'replayed';
  transition_id: string;
  kind: WiredTransitionKind;
  offering_id: string;
  target_offering_id: string | null;
  membership_version: number;
  /** FR-009: the exact late policy and permission applied, or null in-window. */
  late_override: ReturnType<typeof lateOverrideResultOf>;
  /**
   * FR-009: load per declared load kind before and after the transition, as
   * revalidated when it applied. Not stored: a replay reports null and keeps
   * the same transition identity.
   */
  load_consequence: TransitionLoadConsequence[] | null;
}

/** A stored transition row, as read back for replay or returned after a write. */
export interface StoredTransition {
  transition_id: string;
  kind: string;
  offering_id: string;
  target_offering_id: string | null;
  to_version: number;
  student_id: string;
  academic_year_id: string;
  semester: number;
  late_policy_version?: number | null;
  late_permission_id?: string | null;
  academic_notation?: string | null;
  notice_decision?: string | null;
  refund_decision?: string | null;
}

export function intentReused(): ConflictException {
  return new ConflictException({
    code: 'INTENT_ID_REUSED',
    message: 'intent_id was already used for a different registration',
  });
}

/**
 * A replay must name the same kind, learner, period, offering, target and late
 * permission (FR-009: a permission is stored only when it was applied).
 */
export function sameTransitionIntent(
  prior: StoredTransition,
  kind: string,
  dto: {
    student_id: string;
    academic_year_id: string;
    semester: number;
    offering_id: string;
    late_permission_id?: string;
  },
  targetId: string | null,
): boolean {
  return (
    prior.kind === kind &&
    prior.student_id === dto.student_id &&
    prior.academic_year_id === dto.academic_year_id &&
    prior.semester === dto.semester &&
    prior.offering_id === dto.offering_id &&
    prior.target_offering_id === targetId &&
    (prior.late_permission_id ?? null) === (dto.late_permission_id ?? null)
  );
}

export function transitionResultOf(
  row: StoredTransition,
  status: 'applied' | 'replayed',
  load: TransitionLoadConsequence[] | null = null,
): RegistrationTransitionResult {
  return {
    status,
    transition_id: row.transition_id,
    kind: row.kind as WiredTransitionKind,
    offering_id: row.offering_id,
    target_offering_id: row.target_offering_id,
    membership_version: row.to_version,
    late_override: lateOverrideResultOf(row),
    load_consequence: load,
  };
}
