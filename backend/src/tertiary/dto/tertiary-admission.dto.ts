import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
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
import {
  ADMISSION_OUTCOMES,
  CREDENTIAL_STATES,
  EQUIVALENCY_OUTCOMES,
} from '../tertiary-admission-rules.helper';
import { TertiaryIntentDto, TertiarySchoolDto } from './tertiary-base.dto';

export class TertiaryEvidenceRefDto {
  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  evidence_id!: string;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  kind!: string;

  @ApiProperty({
    description: 'SHA-256 of the exact evidence bytes (lowercase hex)',
  })
  @Matches(/^[0-9a-f]{64}$/)
  sha256!: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  fields!: Record<string, unknown>;
}

export class TertiarySubmitApplicationDto extends TertiaryIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  offering_id!: string;

  @ApiProperty({ maxLength: 128, description: 'Opaque applicant reference' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  applicant_ref!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Applicant principal, when one exists',
  })
  @IsOptional()
  @IsUUID()
  applicant_user_id?: string;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description: 'Staff declared as conflicted',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  declared_conflict_user_ids?: string[];

  @ApiProperty({ type: [TertiaryEvidenceRefDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => TertiaryEvidenceRefDto)
  evidence!: TertiaryEvidenceRefDto[];
}

export class TertiaryRecordDecisionDto extends TertiaryIntentDto {
  @ApiProperty({
    maximum: 2147483647,
    description: 'Case version the reviewer decided against',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ enum: ADMISSION_OUTCOMES })
  @IsIn([...ADMISSION_OUTCOMES])
  outcome!: (typeof ADMISSION_OUTCOMES)[number];

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Exact programme criteria (policy) version decided against',
  })
  @IsUUID()
  criteria_version_id!: string;

  @ApiProperty({
    type: [String],
    description: 'Evidence items the reviewer actually reviewed',
  })
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  reviewed_evidence_ids!: string[];

  @ApiPropertyOptional({
    description:
      'Never decides anything; a decision resting on it alone is refused',
  })
  @IsOptional()
  @IsNumber()
  assessment_score?: number;
}

export class TertiaryOfferResponseDto extends TertiaryIntentDto {
  @ApiProperty({ enum: ['ACCEPT', 'DECLINE', 'REQUEST_CORRECTION'] })
  @IsIn(['ACCEPT', 'DECLINE', 'REQUEST_CORRECTION'])
  response!: 'ACCEPT' | 'DECLINE' | 'REQUEST_CORRECTION';

  @ApiProperty({
    maximum: 2147483647,
    description: 'Exact offer (decision base) version being answered',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  offer_version!: number;

  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  applicant_ref!: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class TertiaryPacketQueryDto extends TertiarySchoolDto {}

export class TertiaryEquivalencyDecisionDto extends TertiaryIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  case_id!: string;

  @ApiProperty({ description: 'SHA-256 of the exact credential evaluated' })
  @Matches(/^[0-9a-f]{64}$/)
  credential_hash!: string;

  @ApiProperty({ enum: CREDENTIAL_STATES })
  @IsIn([...CREDENTIAL_STATES])
  credential_state!: (typeof CREDENTIAL_STATES)[number];

  @ApiProperty({
    format: 'uuid',
    description: 'Exact programme criteria (policy) version',
  })
  @IsUUID()
  criteria_version_id!: string;

  @ApiProperty({ enum: EQUIVALENCY_OUTCOMES })
  @IsIn([...EQUIVALENCY_OUTCOMES])
  outcome!: (typeof EQUIVALENCY_OUTCOMES)[number];

  @ApiProperty({
    maxLength: 500,
    description: 'Safe reason shown to the applicant',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  safe_reason!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The decision this one corrects (required once one exists)',
  })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;
}
