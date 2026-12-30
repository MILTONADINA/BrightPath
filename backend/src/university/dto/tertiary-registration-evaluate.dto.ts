import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * FR-004: one claimed accommodation for one requested offering. The record must
 * be approved by the authority the effective registration policy names, bound to
 * this tenant, school, learner and offering, unexpired and unconsumed; otherwise
 * the accommodation predicate refuses (stale or unauthorised).
 */
export class TertiaryRegistrationAccommodationClaimDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Requested offering the claim applies to',
  })
  @IsUUID()
  offering_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Approved registration accommodation record',
  })
  @IsUUID()
  accommodation_id!: string;
}

/**
 * FR-003 / FR-004 / BP-BLUEPRINT-0505-001: evaluate one learner's proposed
 * course offerings against one consistent read of the learner, the effective
 * period window, policy, rules, achievements, slots, held seats and accommodation
 * claims. Read-only; nothing is reserved.
 */
export class EvaluateTertiaryRegistrationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  @ApiProperty({ minimum: 1, maximum: 20 })
  @IsInt()
  @Min(1)
  @Max(20)
  semester!: number;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Course offerings to evaluate together',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  offering_ids!: string[];

  @ApiPropertyOptional({
    type: [TertiaryRegistrationAccommodationClaimDto],
    maxItems: 20,
    description:
      'Optional accommodation claims; an offering with no claim requires no accommodation',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => TertiaryRegistrationAccommodationClaimDto)
  accommodations?: TertiaryRegistrationAccommodationClaimDto[];
}

/** The live versions read, to be passed back as validated_versions on submit. */
export class TertiaryRegistrationEvaluateVersionsDto {
  @ApiProperty({ minimum: 0 })
  catalogue!: number;

  @ApiProperty({ minimum: 0 })
  achievement!: number;

  @ApiProperty({ minimum: 0 })
  timetable!: number;
}

/** The effective registration window that decided the window predicate (FR-003). */
export class TertiaryRegistrationEvaluateWindowDto {
  @ApiProperty()
  open!: boolean;

  @ApiProperty({ enum: ['period_version', 'semester'] })
  source!: 'period_version' | 'semester';

  @ApiProperty({ type: String, nullable: true })
  period_key!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  period_version!: number | null;
}

export class TertiaryRegistrationEvaluateOfferingDto {
  @ApiProperty({ format: 'uuid' })
  offering_id!: string;

  @ApiProperty({
    type: [String],
    enum: [
      'authority',
      'membership',
      'window',
      'prerequisite',
      'corequisite',
      'repeat',
      'load',
      'accommodation',
      'timetable_collision',
    ],
    description: 'Every failing predicate; empty when the offering is valid',
  })
  failing!: string[];
}

export class TertiaryRegistrationEvaluateResponseDto {
  @ApiProperty({ enum: ['evaluated'] })
  status!: 'evaluated';

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  academic_year_id!: string;

  @ApiProperty()
  semester!: number;

  @ApiProperty({
    description: 'Membership version to pass back as base_version on submit',
  })
  membership_version!: number;

  @ApiProperty({ type: TertiaryRegistrationEvaluateVersionsDto })
  validated_versions!: TertiaryRegistrationEvaluateVersionsDto;

  @ApiProperty({ type: TertiaryRegistrationEvaluateWindowDto })
  window!: TertiaryRegistrationEvaluateWindowDto;

  @ApiProperty({
    description: 'True only when no offering has a failing predicate',
  })
  eligible!: boolean;

  @ApiProperty({ type: [TertiaryRegistrationEvaluateOfferingDto] })
  offerings!: TertiaryRegistrationEvaluateOfferingDto[];
}
