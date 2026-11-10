import { BadRequestException } from '@nestjs/common';

/**
 * Feature 63 FR-003: every indicator value is contestable. A contest is raised
 * by the learner or an authorised representative, reviewed by a human and ends
 * in an outcome. A review changes only the contest; marks, attendance and
 * enrolment are never written from here (FR-003).
 */

export const CONTEST_OUTCOMES = ['UPHELD', 'REJECTED', 'NEEDS_INFO'] as const;
export type ContestOutcome = (typeof CONTEST_OUTCOMES)[number];

export type ContestState = 'OPEN' | 'REVIEWED';

export interface ContestReviewResult {
  state: ContestState;
  /** Only a terminal outcome closes the contest; NEEDS_INFO keeps it OPEN. */
  outcome: ContestOutcome;
}

export function reviewContestState(
  outcome: ContestOutcome,
): ContestReviewResult {
  if (outcome === 'NEEDS_INFO') return { state: 'OPEN', outcome };
  return { state: 'REVIEWED', outcome };
}

/** Reason text is required and must be non-blank (table check, repeated here for the 400 path). */
export function assertContestReason(reason: string): string {
  const trimmed = reason.trim();
  if (trimmed.length === 0 || trimmed.length > 2000) {
    throw new BadRequestException({
      code: 'PARTICIPATION.CONTEST.REASON_INVALID',
    });
  }
  return trimmed;
}
