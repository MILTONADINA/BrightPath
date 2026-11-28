import type { ProgressionBatch } from '@/lib/api/learner-membership/progression';

export function batchHasUnrunItems(batch: ProgressionBatch): boolean {
  return batch.counts.not_applied > 0 || batch.items.some((item) => item.outcome === null);
}
