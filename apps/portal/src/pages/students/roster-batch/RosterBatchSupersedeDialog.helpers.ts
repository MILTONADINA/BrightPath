import { type LearnerBatchSupersedeInput } from '@/lib/api/learner-batches';
import type { RosterBatchStringKey } from './roster-batch.strings';

export const SUPERSEDING_OUTCOME_LABELS: Record<LearnerBatchSupersedeInput['outcome'], RosterBatchStringKey> = {
  withdrawn: 'supersedingWithdrawn',
  resubmission_required: 'supersedingResubmission',
  upheld: 'supersedingUpheld',
};
