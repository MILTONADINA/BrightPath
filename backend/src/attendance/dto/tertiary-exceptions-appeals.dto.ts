import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class TertiaryRequestExceptionDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() learner_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() exam_ref!: string;
  @ApiProperty({ minimum: 1, maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  exam_version!: number;
  @ApiProperty({
    format: 'uuid',
    description: 'Approved ELIGIBILITY rule version the exception binds',
  })
  @IsUUID()
  rule_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Approved EXCEPTION policy version',
  })
  @IsUUID()
  exception_policy_id!: string;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;

  @ApiProperty({ type: [String], minItems: 1, maxItems: 20 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  evidence_refs!: string[];

  @ApiProperty({
    format: 'date-time',
    description: 'Required; an exception never lasts indefinitely',
  })
  @IsDateString()
  expires_at!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Exception this one supersedes (lineage)',
  })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;
}

export const TERTIARY_EXCEPTION_OUTCOMES = ['APPROVED', 'REJECTED'] as const;

export class TertiaryDecideExceptionDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;

  @ApiProperty({ enum: TERTIARY_EXCEPTION_OUTCOMES })
  @IsIn(TERTIARY_EXCEPTION_OUTCOMES as unknown as string[])
  outcome!: (typeof TERTIARY_EXCEPTION_OUTCOMES)[number];

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;
}

export class TertiaryExceptionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty({ format: 'uuid' }) exam_ref!: string;
  @ApiProperty() exam_version!: number;
  @ApiProperty({ format: 'uuid' }) rule_id!: string;
  @ApiProperty({ enum: ['REQUESTED', 'APPROVED', 'REJECTED'] }) state!: string;
  @ApiProperty({ format: 'uuid' }) requested_by!: string;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' }) approved_by!:
    string | null;
  @ApiProperty({ format: 'date-time' }) expires_at!: string;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  decided_at!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  supersedes_id!: string | null;
}

export const TERTIARY_APPEAL_TARGETS = [
  'ELIGIBILITY_DECISION',
  'EXCUSE_DECISION',
  'EXCEPTION_DECISION',
  'NOTICE',
] as const;
export type TertiaryAppealTarget = (typeof TERTIARY_APPEAL_TARGETS)[number];

export class TertiaryFileAppealDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;

  @ApiProperty({ enum: TERTIARY_APPEAL_TARGETS })
  @IsIn(TERTIARY_APPEAL_TARGETS as unknown as string[])
  target_kind!: TertiaryAppealTarget;

  @ApiProperty({ format: 'uuid' }) @IsUUID() target_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Version of the target the appeal is against',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  reasons!: string;
}

export const TERTIARY_APPEAL_OUTCOMES = ['UPHELD', 'NOT_UPHELD'] as const;

export class TertiaryDecideAppealDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;

  @ApiProperty({ enum: TERTIARY_APPEAL_OUTCOMES })
  @IsIn(TERTIARY_APPEAL_OUTCOMES as unknown as string[])
  outcome!: (typeof TERTIARY_APPEAL_OUTCOMES)[number];

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'Current outcome version of the appeal (0 when none)',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  reasons!: string;
}

export class TertiaryAppealViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: TERTIARY_APPEAL_TARGETS }) target_kind!: string;
  @ApiProperty({ format: 'uuid' }) target_id!: string;
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty({ enum: ['OPEN', 'DECIDED'] }) status!: string;
  @ApiProperty() base_version!: number;
  @ApiProperty({ type: String, nullable: true, enum: TERTIARY_APPEAL_OUTCOMES })
  outcome!: string | null;
  @ApiProperty() outcome_version!: number;
}
