import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const RETENTION_COPIES = [
  'evidence',
  'projection',
  'export',
  'backup',
] as const;

const RETENTION_ACTIONS = ['purge', 'retain', 'seal'] as const;

/** FR-014: places a legal hold on one evidence item. Holds are append-only. */
export class PlaceLegalHoldDto {
  @ApiProperty({ description: 'Client-generated intent id', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Why the hold is placed', maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reason!: string;
}

/** One copy of one evidence item and what the plan does to it. */
export class RetentionStepDto {
  @ApiProperty({ enum: RETENTION_COPIES })
  @IsIn(RETENTION_COPIES)
  copy!: (typeof RETENTION_COPIES)[number];

  @ApiProperty({ enum: RETENTION_ACTIONS })
  @IsIn(RETENTION_ACTIONS)
  action!: (typeof RETENTION_ACTIONS)[number];

  @ApiProperty({
    description: 'Evidence item the copy belongs to',
    format: 'uuid',
  })
  @IsUUID()
  item_id!: string;
}

/**
 * FR-014: one exact reviewed retention plan for one school. The operator is the
 * authenticated actor; the reviewer is a different named user. No legal period
 * is supplied or defaulted: the plan cites its own legal basis.
 */
export class ExecuteRetentionPlanDto {
  @ApiProperty({ description: 'Client-generated intent id', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'School (organization) the plan runs for',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'User who reviewed the plan', format: 'uuid' })
  @CanonicalUuid()
  @IsUUID()
  reviewed_by!: string;

  @ApiProperty({ description: 'Cited legal basis of the plan', maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  legal_basis_ref!: string;

  @ApiPropertyOptional({
    description:
      'Refuse the whole run when a purge hits a legal hold (default: report the held copy as an exception)',
  })
  @IsOptional()
  @IsBoolean()
  refuse_if_held?: boolean;

  @ApiProperty({ type: [RetentionStepDto], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => RetentionStepDto)
  steps!: RetentionStepDto[];
}

/** FR-014: the school whose learner-status aggregate is read. */
export class AggregateQueryDto {
  @ApiProperty({ description: 'School (organization) id', format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}
