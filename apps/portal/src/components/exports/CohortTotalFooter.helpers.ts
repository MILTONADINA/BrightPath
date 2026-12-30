import { formatCohortAsOf } from '@/lib/cohort-exports/state-labels';
import type { CohortTotalsEnvelope } from '@/lib/cohort-exports/types';

export function isAuthoritativeCohortTotal(envelope: CohortTotalsEnvelope): boolean {
  return (
    envelope.completeness === 'SNAPSHOT' &&
    typeof envelope.cohort_total === 'number' &&
    formatCohortAsOf(envelope.as_of) !== null
  );
}
