import { Prisma } from '@prisma/client';
import {
  LEARNER_BATCH_PAGE_DEFAULT,
  LEARNER_BATCH_PAGE_MAX,
} from './learner-batch.constants';
import type { LearnerBatchRow } from './learner-batch-scope.helper';
import type {
  Feature96LearnerBatchItemPageDto,
  Feature96LearnerBatchSummaryDto,
} from './dto/learner-batch-response.dto';

export function toLearnerBatchSummary(
  batch: LearnerBatchRow,
): Feature96LearnerBatchSummaryDto {
  if (!batch.academic_year_id)
    throw new Error('Learner batch has no academic year');
  return {
    batch_id: batch.id,
    intent_id: batch.intent_id,
    organization_id: batch.organization_id,
    academic_year_id: batch.academic_year_id,
    state: batch.state,
    total_items: batch.total_items,
    next_item_index: batch.next_item_index,
    counts: {
      pending: batch.pending_count,
      committed: batch.committed_count,
      rejected: batch.rejected_count,
      conflicted: batch.conflicted_count,
      indeterminate: batch.indeterminate_count,
      skipped_duplicate: batch.skipped_duplicate_count,
    },
    contract_version: batch.contract_version,
  };
}

type ItemReader = Pick<
  Prisma.TransactionClient,
  'learner_batch_items' | 'learner_batch_item_supersessions'
>;

/**
 * Keyset page of items (<= 100) by item_index, each with its latest appended
 * superseding outcome (FR-005). Every read carries tenant + school + batch.
 */
export async function findLearnerBatchItemPage(
  prisma: ItemReader,
  batch: LearnerBatchRow,
  query: { limit?: number; after?: number },
): Promise<Feature96LearnerBatchItemPageDto> {
  const limit = Math.min(
    query.limit ?? LEARNER_BATCH_PAGE_DEFAULT,
    LEARNER_BATCH_PAGE_MAX,
  );
  const rows = await prisma.learner_batch_items.findMany({
    where: {
      tenant_id: batch.tenant_id,
      organization_id: batch.organization_id,
      batch_id: batch.id,
      item_index: { gt: query.after ?? -1 },
    },
    orderBy: { item_index: 'asc' },
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  const indexes = page.map((r) => r.item_index);
  const supersessions = indexes.length
    ? await prisma.learner_batch_item_supersessions.findMany({
        where: {
          tenant_id: batch.tenant_id,
          organization_id: batch.organization_id,
          batch_id: batch.id,
          item_index: { in: indexes },
        },
        orderBy: [{ item_index: 'asc' }, { sequence: 'asc' }],
        select: { item_index: true, outcome: true },
        // Bounded: <= 100 items on the page; supersessions per item are few
        // and append-only, capped generously.
        take: indexes.length * 20,
      })
    : [];
  const latest = new Map<number, string>();
  for (const s of supersessions) latest.set(s.item_index, s.outcome);
  const hasMore = rows.length > limit;
  return {
    data: page.map((r) => ({
      item_index: r.item_index,
      item_id: r.item_id,
      learner_number: r.learner_number,
      first_name: r.first_name,
      last_name: r.last_name,
      outcome: r.outcome,
      error_code: r.error_code,
      validation_code: r.validation_code,
      policy_version: r.policy_version,
      effect_id: r.effect_id,
      student_id: r.student_id,
      enrollment_id: r.enrollment_id,
      superseding_outcome: latest.get(r.item_index) ?? null,
    })),
    pagination: 'LIVE_KEYSET' as const,
    meta: {
      limit,
      hasMore,
      nextAfter: hasMore ? page[page.length - 1].item_index : null,
    },
  };
}
