import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  LEARNER_BATCH_OUTCOMES,
  LEARNER_BATCH_STATES,
} from '../learner-batch.constants';

export class Feature96LearnerBatchCountsDto {
  @ApiProperty() pending!: number;
  @ApiProperty() committed!: number;
  @ApiProperty() rejected!: number;
  @ApiProperty() conflicted!: number;
  @ApiProperty() indeterminate!: number;
  @ApiProperty() skipped_duplicate!: number;
}

/** Batch aggregate. `state` is never `committed` unless every item is. */
export class Feature96LearnerBatchSummaryDto {
  @ApiProperty({ format: 'uuid' }) batch_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty({ enum: Object.values(LEARNER_BATCH_STATES) }) state!: string;
  @ApiProperty() total_items!: number;
  @ApiProperty({ description: 'First item index not yet terminal' })
  next_item_index!: number;
  @ApiProperty({ type: Feature96LearnerBatchCountsDto })
  counts!: Feature96LearnerBatchCountsDto;
  @ApiProperty() contract_version!: number;
}

export class Feature96LearnerBatchItemViewDto {
  @ApiProperty() item_index!: number;
  @ApiProperty({ format: 'uuid' }) item_id!: string;
  @ApiProperty() learner_number!: string;
  @ApiProperty() first_name!: string;
  @ApiProperty() last_name!: string;
  @ApiProperty({ enum: Object.values(LEARNER_BATCH_OUTCOMES) })
  outcome!: string;
  @ApiPropertyOptional({ type: String, nullable: true }) error_code!:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) validation_code!:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) policy_version!:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true, format: 'uuid' })
  effect_id!: string | null;
  @ApiPropertyOptional({ type: String, nullable: true, format: 'uuid' })
  student_id!: string | null;
  @ApiPropertyOptional({ type: String, nullable: true, format: 'uuid' })
  enrollment_id!: string | null;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Latest appended superseding outcome (FR-005), if any',
  })
  superseding_outcome!: string | null;
}

export class Feature96LearnerBatchItemPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiPropertyOptional({ nullable: true }) nextAfter!: number | null;
}

export class Feature96LearnerBatchItemPageDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [Feature96LearnerBatchItemViewDto] })
  data!: Feature96LearnerBatchItemViewDto[];
  @ApiProperty({ type: Feature96LearnerBatchItemPageMetaDto })
  meta!: Feature96LearnerBatchItemPageMetaDto;
}

export class Feature96LearnerBatchSupersessionDto {
  @ApiProperty({ format: 'uuid' }) supersession_id!: string;
  @ApiProperty() item_index!: number;
  @ApiProperty() sequence!: number;
  @ApiProperty() kind!: string;
  @ApiProperty() reason_class!: string;
  @ApiProperty() prior_outcome!: string;
  @ApiProperty() outcome!: string;
  @ApiPropertyOptional({ type: String, nullable: true, format: 'uuid' })
  withdrawn_enrollment_id!: string | null;
}
