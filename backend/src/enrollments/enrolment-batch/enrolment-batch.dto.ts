import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty, PickType, ApiPropertyOptional } from '@nestjs/swagger';
import { CreateEnrolmentMembershipDto } from '../../enrolment-create/dto/create-enrolment-membership.dto';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
  IsOptional,
} from 'class-validator';

export class EnrolmentBatchItemDto {
  @ApiProperty({ format: 'uuid' })
  @CanonicalUuid()
  @IsUUID('4')
  item_id!: string;

  @ApiProperty({ format: 'uuid' })
  @CanonicalUuid()
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @Matches(/\S/)
  learner_number!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Omit to authorize the existing learner record at commit; the published policy must list EXISTING_LEARNER_RECORD',
  })
  @IsOptional()
  @CanonicalUuid()
  @IsUUID()
  prerequisite_record_id?: string;
}

/** Existing learners only; one cohort determines the academic period. */
export class EnrolmentBatchCreateDto extends PickType(
  CreateEnrolmentMembershipDto,
  [
    'organization_id',
    'cohort_version_id',
    'effective_from',
    'intent_id',
  ] as const,
) {
  @ApiProperty({ type: [EnrolmentBatchItemDto], minItems: 1, maxItems: 1500 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1500)
  @ValidateNested({ each: true })
  @Type(() => EnrolmentBatchItemDto)
  items!: EnrolmentBatchItemDto[];
}
