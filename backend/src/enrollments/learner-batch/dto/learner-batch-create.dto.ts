import { CanonicalUuid } from '../../../common/validation/canonical-uuid';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  LEARNER_BATCH_ITEM_STATUSES,
  LEARNER_BATCH_MAX_ITEMS,
} from '../learner-batch.constants';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/**
 * Row 51 minimum-data roster row: name, school learner number and status.
 * Legacy placement metadata is optional and has no effect. Date of birth and sex are
 * optional: the LB-08 legal matrix does not require them, so a new learner is
 * created with both recorded as absent. Any other property (history, national
 * id, health, photo, address, guardian/payer, login, notification) is refused
 * by the global ValidationPipe (forbidNonWhitelisted) before any effect.
 */
export class Feature96LearnerBatchItemDto {
  @ApiProperty({
    description: 'School learner number (unique key per school)',
    maxLength: 100,
  })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @Matches(/^[\p{L}\p{N}][\p{L}\p{N}/._-]*$/u, {
    message: 'learner_number may contain letters, digits, / . _ - only',
  })
  learner_number!: string;

  @ApiProperty({ maxLength: 100 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  first_name!: string;

  @ApiProperty({ maxLength: 100 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  last_name!: string;

  @ApiPropertyOptional({
    description:
      'Legacy placement metadata; not used for learner-only onboarding',
  })
  @IsOptional()
  @CanonicalUuid()
  @IsUUID('4')
  grade_level_id?: string;

  @ApiPropertyOptional({
    description:
      'Legacy placement metadata; not used for learner-only onboarding',
  })
  @IsOptional()
  @CanonicalUuid()
  @IsUUID('4')
  class_section_id?: string;

  @ApiProperty({ enum: LEARNER_BATCH_ITEM_STATUSES })
  @IsIn(LEARNER_BATCH_ITEM_STATUSES)
  status!: (typeof LEARNER_BATCH_ITEM_STATUSES)[number];

  @ApiPropertyOptional({
    description: 'Only used when a new learner record must be created',
    format: 'date',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  date_of_birth?: string;

  @ApiPropertyOptional({
    description: 'Only used when a new learner record must be created',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  gender?: string;
}

/** POST /enrollments/batches — the no-effect validation pass (FR-004). */
export class Feature96LearnerBatchCreateDto {
  @ApiProperty({ description: 'Client intent id (OWNER-API-001)' })
  @CanonicalUuid()
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ description: 'Leaf school (organization) the batch targets' })
  @CanonicalUuid()
  @IsUUID('4')
  organization_id!: string;

  @ApiProperty({
    description: 'Batch reference period; onboarding creates no membership',
  })
  @CanonicalUuid()
  @IsUUID('4')
  academic_year_id!: string;

  @ApiProperty({
    type: [Feature96LearnerBatchItemDto],
    minItems: 1,
    maxItems: LEARNER_BATCH_MAX_ITEMS,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(LEARNER_BATCH_MAX_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => Feature96LearnerBatchItemDto)
  items!: Feature96LearnerBatchItemDto[];
}
