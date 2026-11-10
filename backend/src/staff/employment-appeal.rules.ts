import { ForbiddenException } from '@nestjs/common';

/** Outcomes an independent reviewer may record (feature-16 FR-002). */
export const EMPLOYMENT_APPEAL_OUTCOMES = ['upheld', 'dismissed'] as const;
export type EmploymentAppealOutcome =
  (typeof EMPLOYMENT_APPEAL_OUTCOMES)[number];

/**
 * The deciding actor of a transition may not open an appeal against it. The
 * message names no identifiers so the denial does not leak protected data.
 */
export function assertMayOpenAppeal(actorId: string, decidedBy: string): void {
  if (actorId === decidedBy) {
    throw new ForbiddenException({
      code: 'APPEAL_DECIDING_ACTOR',
      message: 'The deciding actor cannot open an appeal of their own decision',
    });
  }
}

/**
 * Review is independent: neither the deciding actor nor the opener may review
 * the appeal (FR-002, FR-020). Checked again in the database as a CHECK.
 */
export function assertIndependentReviewer(
  actorId: string,
  decidedBy: string,
  openedBy: string,
): void {
  if (actorId === decidedBy || actorId === openedBy) {
    throw new ForbiddenException({
      code: 'APPEAL_REVIEWER_CONFLICT',
      message: 'The appeal reviewer must be independent of the decision',
    });
  }
}

/** A restoration may not be recorded by the deciding actor of the appealed decision. */
export function assertMayRecordRestoration(
  actorId: string,
  decidedBy: string,
): void {
  if (actorId === decidedBy) {
    throw new ForbiddenException({
      code: 'RESTORATION_DECIDING_ACTOR',
      message:
        'The deciding actor cannot record the restoration of their own decision',
    });
  }
}
