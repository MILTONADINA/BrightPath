import type { JourneyGraderAttempt } from '@/hooks/queries/useLmsAssignmentJourney';

export function learnerLabel(row: JourneyGraderAttempt): string {
  return row.learner.displayName ?? 'Learner';
}
