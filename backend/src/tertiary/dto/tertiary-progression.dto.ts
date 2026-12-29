import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PROGRESSION_KINDS } from '../tertiary-policy-bodies.helper';
import { TertiaryIntentDto, TertiarySchoolDto } from './tertiary-base.dto';

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class TertiaryProgressionDecisionDto extends TertiaryIntentDto {
  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  learner_ref!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Learner principal, for the conflict check',
  })
  @IsOptional()
  @CanonicalUuid()
  @IsUUID()
  learner_user_id?: string;

  @ApiProperty({ enum: PROGRESSION_KINDS })
  @IsIn([...PROGRESSION_KINDS])
  kind!: (typeof PROGRESSION_KINDS)[number];

  @ApiProperty({
    maxLength: 64,
    description: 'Outcome code defined by the approved rule',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  outcome_code!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Exact approved standing rule (policy) version',
  })
  @IsUUID()
  rule_version_id!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description:
      'Calculated evidence: calculation_version, calculated_value, source_ref',
  })
  @IsObject()
  evidence!: Record<string, unknown>;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The decision this corrects (required once one exists)',
  })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;
}

export class TertiaryDeferralDecisionDto extends TertiaryIntentDto {
  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  learner_ref!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Learner principal, for the conflict check',
  })
  @IsOptional()
  @CanonicalUuid()
  @IsUUID()
  learner_user_id?: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  offering_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Exact deferral policy version decided against',
  })
  @IsUUID()
  policy_version_id!: string;

  @ApiProperty({ enum: ['APPROVED', 'REFUSED'] })
  @IsIn(['APPROVED', 'REFUSED'])
  outcome!: 'APPROVED' | 'REFUSED';

  @ApiProperty({ description: 'School-local date (YYYY-MM-DD)' })
  @Matches(LOCAL_DATE)
  effective_from!: string;

  @ApiProperty({
    description:
      'School-local date (YYYY-MM-DD); explicit, no default duration',
  })
  @Matches(LOCAL_DATE)
  effective_to!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  requested_at!: Date;

  @ApiProperty({
    maxLength: 2000,
    description: 'Protected reason; stored apart from the decision',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason_text!: string;

  @ApiPropertyOptional({ maxLength: 256 })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  evidence_ref?: string;
}

export class TertiaryReinstatementDto extends TertiaryIntentDto {
  @ApiProperty({
    description: 'School-local date reinstatement takes effect (YYYY-MM-DD)',
  })
  @Matches(LOCAL_DATE)
  effective_from!: string;

  @ApiProperty({
    type: [String],
    description: 'Programme prerequisites the learner now satisfies',
  })
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  satisfied_prerequisites!: string[];
}

export class TertiaryLearnerStatusQueryDto extends TertiarySchoolDto {}
export class TertiaryDeferralReasonQueryDto extends TertiarySchoolDto {}

export class TertiaryClearanceDto extends TertiaryIntentDto {
  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  learner_ref!: string;

  @ApiProperty({
    enum: ['debt', 'library', 'accommodation', 'ceremony_logistics'],
  })
  @IsIn(['debt', 'library', 'accommodation', 'ceremony_logistics'])
  kind!: 'debt' | 'library' | 'accommodation' | 'ceremony_logistics';

  @ApiProperty({ enum: ['OPEN', 'CLEARED'] })
  @IsIn(['OPEN', 'CLEARED'])
  status!: 'OPEN' | 'CLEARED';

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The record this supersedes (required once one exists)',
  })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;
}

export class TertiaryClearanceRestrictionDto extends TertiaryIntentDto {
  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  learner_ref!: string;

  @ApiProperty({
    enum: ['debt', 'library', 'accommodation', 'ceremony_logistics'],
  })
  @IsIn(['debt', 'library', 'accommodation', 'ceremony_logistics'])
  kind!: 'debt' | 'library' | 'accommodation' | 'ceremony_logistics';

  @ApiProperty({
    format: 'uuid',
    description: 'Exact clearance policy version',
  })
  @IsUUID()
  policy_version_id!: string;

  @ApiProperty({
    maxLength: 128,
    description: 'Restriction scope; may not exceed the policy minimum impact',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  restriction_scope!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The record this supersedes (required once one exists)',
  })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;
}

export class TertiaryCourseResultDto {
  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  course_ref!: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  attempt_no!: number;

  @ApiProperty({ description: 'Decimal string' })
  @Matches(/^\d{1,5}(\.\d{1,4})?$/)
  score!: string;

  @ApiProperty({ description: 'Decimal string, > 0' })
  @Matches(/^(?!0+(\.0+)?$)\d{1,5}(\.\d{1,4})?$/)
  weight!: string;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  scale_version!: string;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  rounding_version!: string;
}

export class TertiaryClassifyAwardDto extends TertiaryIntentDto {
  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  learner_ref!: string;

  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  award_ref!: string;

  @ApiProperty({ format: 'uuid', description: 'Exact award policy version' })
  @IsUUID()
  policy_version_id!: string;

  @ApiProperty({ type: [TertiaryCourseResultDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => TertiaryCourseResultDto)
  results!: TertiaryCourseResultDto[];
}

export class TertiaryRecordAwardDto extends TertiaryIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  classification_id!: string;

  @ApiProperty({
    maxLength: 64,
    description: 'Audience the award belongs to (graduating group)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  audience!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The award this corrects (required once one exists)',
  })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;
}
