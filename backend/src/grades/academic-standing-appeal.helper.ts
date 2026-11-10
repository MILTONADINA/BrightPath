/**
 * FR-028 (BP-BLUEPRINT-0594-001): pure appeal admission rules. A filing is admitted on
 * time; after the deadline it is admitted only with a recorded exception reason and only
 * when the decider is not the one who would approve it. A reviewer who filed the appeal
 * or who made the decision is in conflict. No GPA is an input.
 */

export type AppealRefusalCode =
  'STANDING.APPEAL.DEADLINE_PASSED' | 'APPEAL.EXCEPTION.CONFLICT';

export type AppealAdmission =
  | { admitted: true; filedAfterDeadline: boolean }
  | { admitted: false; code: AppealRefusalCode };

export interface AppealFilingFacts {
  now: Date;
  appealDeadline: Date;
  exceptionReason: string | null;
  filerId: string;
  deciderId: string;
}

export function admitFiling(facts: AppealFilingFacts): AppealAdmission {
  const late = facts.now.getTime() > facts.appealDeadline.getTime();
  if (!late) return { admitted: true, filedAfterDeadline: false };
  if (!facts.exceptionReason) {
    return { admitted: false, code: 'STANDING.APPEAL.DEADLINE_PASSED' };
  }
  if (facts.filerId === facts.deciderId) {
    return { admitted: false, code: 'APPEAL.EXCEPTION.CONFLICT' };
  }
  return { admitted: true, filedAfterDeadline: true };
}

/** True when the reviewer filed the appeal or made the decision under appeal. */
export function reviewerConflicts(input: {
  reviewerId: string;
  filerId: string;
  deciderId: string;
}): boolean {
  return (
    input.reviewerId === input.filerId || input.reviewerId === input.deciderId
  );
}
