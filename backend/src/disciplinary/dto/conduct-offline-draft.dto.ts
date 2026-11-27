import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/**
 * FR-018 (server half): the typed intent of one offline conduct report draft.
 * The global ValidationPipe runs with whitelist + forbidNonWhitelisted, so a
 * draft carrying status, finding, sanction, guilt, tenant_id, school or any
 * other unlisted field is refused with 400 before the service runs. A draft is
 * an allegation intent only; it never carries an outcome.
 */
export const CONDUCT_OFFLINE_DRAFT_MAX_ITEMS = 20;
export const CONDUCT_OFFLINE_DRAFT_NARRATIVE_MAX = 5000;

export class ConductOfflineDraftIntentDto {
  @ApiProperty({
    description: 'Stable client intent id the draft will be submitted with',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Reporter narrative as written',
    maxLength: CONDUCT_OFFLINE_DRAFT_NARRATIVE_MAX,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(CONDUCT_OFFLINE_DRAFT_NARRATIVE_MAX)
  narrative!: string;

  @ApiProperty({ description: 'Instant the event occurred (ISO 8601)' })
  @IsDateString()
  occurredAt!: string;

  @ApiProperty({
    description: 'Instant the draft was written on the device (ISO 8601)',
  })
  @IsDateString()
  reportedAt!: string;

  @ApiPropertyOptional({
    description: 'Learner the report names, when known',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  studentRef?: string;

  @ApiPropertyOptional({
    description: 'Reporter contact the reporter chose to share',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reporterContact?: string;
}

export class ConductOfflineDraftValidateDto {
  @ApiProperty({
    type: [ConductOfflineDraftIntentDto],
    minItems: 1,
    maxItems: CONDUCT_OFFLINE_DRAFT_MAX_ITEMS,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(CONDUCT_OFFLINE_DRAFT_MAX_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => ConductOfflineDraftIntentDto)
  items!: ConductOfflineDraftIntentDto[];
}

export const CONDUCT_OFFLINE_DRAFT_ISSUES = [
  'NARRATIVE_BLANK',
  'OCCURRED_AFTER_REPORTED',
  'REPORTED_IN_FUTURE',
  'DUPLICATE_INTENT_IN_BATCH',
] as const;

export type ConductOfflineDraftIssue =
  (typeof CONDUCT_OFFLINE_DRAFT_ISSUES)[number];

export class ConductOfflineDraftItemResultDto {
  @ApiProperty({ format: 'uuid' })
  intent_id!: string;

  @ApiProperty()
  valid!: boolean;

  @ApiProperty({ enum: CONDUCT_OFFLINE_DRAFT_ISSUES, isArray: true })
  issues!: ConductOfflineDraftIssue[];
}

export class ConductOfflineDraftValidationDto {
  @ApiProperty({ type: [ConductOfflineDraftItemResultDto] })
  results!: ConductOfflineDraftItemResultDto[];

  @ApiProperty({
    description:
      'Always false: validation creates no record and is not a submission',
  })
  submitted!: boolean;
}
