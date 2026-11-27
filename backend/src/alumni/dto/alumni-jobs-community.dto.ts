import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  ALUMNI_COMMUNICATION_CHANNELS,
  ALUMNI_FREQUENCY_PERIODS,
  ALUMNI_NEWSLETTER_CONTENT_KINDS,
} from '../../common/capabilities/alumni-jobs-community.capabilities';
import { MODERATION_DECISIONS } from '../../common/graph-alumni-jobs-community-policy-helper';

/**
 * BPB-ALUMNI-JOBS-COMMUNITY DTOs. The global ValidationPipe runs with
 * `forbidNonWhitelisted`, so `cv`, `application_status` or any other unknown
 * field is a 400 before a handler runs (FR-004). There is no CV, application or
 * status property on any DTO here.
 */

class AlumniIntentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency)',
  })
  @IsUUID()
  intent_id!: string;
}

export class AlumniJobsCreatePostingDto extends AlumniIntentDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school (ADR-006)' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ minLength: 3, maxLength: 200 })
  @IsString()
  @Length(3, 200)
  title!: string;

  @ApiProperty({ minLength: 2, maxLength: 200 })
  @IsString()
  @Length(2, 200)
  company!: string;

  @ApiProperty({ minLength: 20, maxLength: 5000 })
  @IsString()
  @Length(20, 5000)
  description!: string;

  @ApiProperty({ description: 'External https destination', maxLength: 2048 })
  @IsString()
  @MaxLength(2048)
  destination_url!: string;

  @ApiProperty({ type: [Number], description: 'Graduation-year audience' })
  @IsArray()
  @ArrayMaxSize(20)
  @IsInt({ each: true })
  @Min(1900, { each: true })
  @Max(2200, { each: true })
  audience_graduation_years!: number[];

  @ApiProperty({ type: [String], description: 'Programme audience ids' })
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  audience_programme_ids!: string[];

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  expires_at!: string;
}

export class AlumniJobsModerationDto extends AlumniIntentDto {
  @ApiProperty({ enum: MODERATION_DECISIONS })
  @IsIn(MODERATION_DECISIONS)
  decision!: (typeof MODERATION_DECISIONS)[number];

  @ApiProperty({ minLength: 3, maxLength: 1000 })
  @IsString()
  @Length(3, 1000)
  reason!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Posting version the decision was made on (CAS)',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;
}

export class AlumniJobsListQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor (last id)',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Narrowing filter only; grants no access',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1900)
  @Max(2200)
  graduation_year?: number;
}

export class AlumniJobsHandoffDto extends AlumniIntentDto {}

export class AlumniJobsReportDto extends AlumniIntentDto {
  @ApiProperty({ minLength: 3, maxLength: 1000 })
  @IsString()
  @Length(3, 1000)
  reason!: string;
}

export class AlumniNewsletterItemDto {
  @ApiProperty({ enum: ALUMNI_NEWSLETTER_CONTENT_KINDS })
  @IsIn(ALUMNI_NEWSLETTER_CONTENT_KINDS)
  kind!: (typeof ALUMNI_NEWSLETTER_CONTENT_KINDS)[number];

  @ApiProperty({ minLength: 1, maxLength: 5000 })
  @IsString()
  @Length(1, 5000)
  body!: string;
}

export class AlumniNewsletterComposeDto extends AlumniIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ minLength: 3, maxLength: 200 })
  @IsString()
  @Length(3, 200)
  title!: string;

  @ApiProperty({ type: [AlumniNewsletterItemDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AlumniNewsletterItemDto)
  items!: AlumniNewsletterItemDto[];
}

export class AlumniNewsletterApproveDto extends AlumniIntentDto {
  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;
}

export class AlumniCommunicationConsentDto extends AlumniIntentDto {
  @ApiProperty({ enum: ALUMNI_COMMUNICATION_CHANNELS })
  @IsIn(ALUMNI_COMMUNICATION_CHANNELS)
  channel!: (typeof ALUMNI_COMMUNICATION_CHANNELS)[number];

  @ApiProperty({ description: 'true grants, false withdraws' })
  @IsBoolean()
  granted!: boolean;

  @ApiPropertyOptional({ minimum: 1, maximum: 31 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  max_per_period?: number;

  @ApiPropertyOptional({ enum: ALUMNI_FREQUENCY_PERIODS })
  @IsOptional()
  @IsIn(ALUMNI_FREQUENCY_PERIODS)
  period?: (typeof ALUMNI_FREQUENCY_PERIODS)[number];
}

/**
 * Owner, notices and exit are optional at the DTO layer on purpose: a missing
 * one is the publish gate's 422 (FR-009), not a generic 400.
 */
export class AlumniCommunityLinkPublishDto extends AlumniIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Provider candidate label (no endorsement)',
    maxLength: 50,
  })
  @IsString()
  @Length(1, 50)
  provider_label!: string;

  @ApiProperty({ minLength: 3, maxLength: 200 })
  @IsString()
  @Length(3, 200)
  title!: string;

  @ApiProperty({ maxLength: 2048 })
  @IsString()
  @MaxLength(2048)
  url!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  owner_principal_id?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  privacy_notice_ref?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  moderation_notice_ref?: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  exit_path?: string;
}

export class AlumniCommunityLinkReportDto extends AlumniIntentDto {
  @ApiProperty({ minLength: 3, maxLength: 1000 })
  @IsString()
  @Length(3, 1000)
  reason!: string;
}

export class AlumniCommunityLinkWithdrawDto extends AlumniIntentDto {
  @ApiProperty({ minLength: 3, maxLength: 1000 })
  @IsString()
  @Length(3, 1000)
  reason!: string;
}
