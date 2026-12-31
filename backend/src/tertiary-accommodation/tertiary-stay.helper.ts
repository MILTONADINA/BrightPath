/**
 * Feature 06 FR-019 (J088, J104): who may approve a draft, and which planned
 * days a new stay may take. Every read carries the tenant predicate and runs
 * inside the tenant's accommodation lock, so the last place has one winner.
 */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { asDate } from './tertiary-residency.helper';

interface Drafted {
  drafted_by?: string | null;
  approved_by?: string | null;
}

/** Rows recorded before approval existed carry no drafter and are in use. */
export const awaitingApproval = (row: Drafted): boolean =>
  !!row.drafted_by && !row.approved_by;

export function assertSecondPerson(row: Drafted, actorId: string): void {
  if (row.drafted_by === actorId) {
    throw new ForbiddenException(
      'The person who recorded this cannot approve it.',
    );
  }
}

export interface Stay {
  from: string;
  to: string;
}

/** A semester or a pair of planned days; never neither, never half a pair. */
export function stayOf(dto: {
  semester_id?: string;
  stay_starts_on?: string;
  stay_ends_on?: string;
}): Stay | null {
  const { stay_starts_on: from, stay_ends_on: to } = dto;
  if (!from && !to && dto.semester_id) return null;
  if (!from || !to) {
    throw new BadRequestException('Give the first and last day of the stay.');
  }
  if (to < from) {
    throw new BadRequestException('The stay ends before it starts.');
  }
  return { from, to };
}

/** Places read per room or learner; more than this is refused, not guessed. */
export const HELD_BOUND = 1000;

interface Planned {
  stay_starts_on?: Date | null;
  stay_ends_on?: Date | null;
}

/** A row without planned days always counts. */
export const sharesDays = (row: Planned, stay: Stay): boolean =>
  (!row.stay_starts_on || row.stay_starts_on <= asDate(stay.to)) &&
  (!row.stay_ends_on || row.stay_ends_on >= asDate(stay.from));
