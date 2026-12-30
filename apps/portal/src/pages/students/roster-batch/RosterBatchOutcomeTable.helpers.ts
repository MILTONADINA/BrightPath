import { LEARNER_BATCH_RETRYABLE_CODES, type LearnerBatchItem } from '@/lib/api/learner-batches';

export const TERMINAL_BATCH_STATES = ['committed', 'completed_with_failures', 'cancelled'];

export function isRetryableItem(item: LearnerBatchItem): boolean {
  const code = item.error_code ?? item.validation_code;
  return item.outcome !== 'pending' && item.outcome !== 'committed' && !!code && LEARNER_BATCH_RETRYABLE_CODES.includes(code);
}

export function isSupersedableItem(item: LearnerBatchItem, batchState: string): boolean {
  return (
    TERMINAL_BATCH_STATES.includes(batchState) &&
    item.outcome !== 'pending' &&
    item.superseding_outcome !== 'withdrawn'
  );
}
