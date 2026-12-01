import { ApiProperty, OmitType } from '@nestjs/swagger';
import { Feature96LearnerBatchSummaryDto } from '../learner-batch/dto/learner-batch-response.dto';
import type { LearnerBatchRow } from '../learner-batch/learner-batch-scope.helper';

export class EnrolmentBatchSummaryDto extends OmitType(
  Feature96LearnerBatchSummaryDto,
  ['academic_year_id'] as const,
) {
  @ApiProperty({ enum: ['enrolment'] })
  operation!: string;

  @ApiProperty({ format: 'uuid' })
  cohort_version_id!: string;

  @ApiProperty({ format: 'date' })
  effective_from!: string;
}

export function enrolmentBatchSummary(
  batch: LearnerBatchRow,
): EnrolmentBatchSummaryDto {
  if (!batch.cohort_version_id || !batch.effective_from)
    throw new Error('Invalid enrolment batch target');
  return {
    batch_id: batch.id,
    intent_id: batch.intent_id,
    organization_id: batch.organization_id,
    operation: 'enrolment',
    cohort_version_id: batch.cohort_version_id,
    effective_from: batch.effective_from.toISOString().slice(0, 10),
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
