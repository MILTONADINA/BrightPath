import { CanonicalUuid } from '../../../common/validation/canonical-uuid';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import {
  LEARNER_BATCH_MAX_ITEMS,
  LEARNER_BATCH_PAGE_MAX,
  LEARNER_BATCH_SUPERSEDE_KINDS,
  LEARNER_BATCH_SUPERSEDE_REASON_CLASSES,
  LEARNER_BATCH_SUPERSEDING_OUTCOMES,
} from '../learner-batch.constants';

/** POST /enrollments/batches/:batchId/commit — start or resume (FR-004). */
export class Feature96LearnerBatchCommitDto {
  @ApiProperty({
    description:
      'Intent id of the batch (the id given at validation); a mismatch is refused',
  })
  @CanonicalUuid()
  @IsUUID('4')
  intent_id!: string;
}

/** POST /enrollments/batches/:batchId/cancel — stops further items. */
export class Feature96LearnerBatchCancelDto {
  @ApiProperty({ description: 'Intent id of the batch' })
  @CanonicalUuid()
  @IsUUID('4')
  intent_id!: string;
}

/** GET /enrollments/batches/:batchId/items — keyset page by item index. */
export class Feature96LearnerBatchItemsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: LEARNER_BATCH_PAGE_MAX })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Return items with item_index greater than this value',
    minimum: -1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(-1)
  @Max(LEARNER_BATCH_MAX_ITEMS)
  after?: number;
}

/**
 * POST /enrollments/batches/:batchId/items/:itemIndex/supersede (FR-005).
 * Appends a reasoned superseding outcome; history is never rewritten.
 */
export class Feature96LearnerBatchSupersedeDto {
  @ApiProperty({ description: 'Intent id of this supersession' })
  @CanonicalUuid()
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ enum: LEARNER_BATCH_SUPERSEDE_KINDS })
  @IsIn(LEARNER_BATCH_SUPERSEDE_KINDS)
  kind!: (typeof LEARNER_BATCH_SUPERSEDE_KINDS)[number];

  @ApiProperty({ enum: LEARNER_BATCH_SUPERSEDE_REASON_CLASSES })
  @IsIn(LEARNER_BATCH_SUPERSEDE_REASON_CLASSES)
  reason_class!: (typeof LEARNER_BATCH_SUPERSEDE_REASON_CLASSES)[number];

  @ApiProperty({ enum: LEARNER_BATCH_SUPERSEDING_OUTCOMES })
  @IsIn(LEARNER_BATCH_SUPERSEDING_OUTCOMES)
  outcome!: (typeof LEARNER_BATCH_SUPERSEDING_OUTCOMES)[number];
}
