import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

/** School-local calendar day (`YYYY-MM-DD`), stored as @db.Date. */
export const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export const CONTRACT_EVIDENCE_KINDS = [
  'CONTRACT_REFERENCE',
  'PAPER_RECORD',
] as const;
export const NOTICE_REQUIREMENTS = ['NONE', 'NOTICE', 'ACCEPTANCE'] as const;
export const NOTICE_KINDS = ['ACKNOWLEDGED', 'ACCEPTED'] as const;

/** FR-002: one employment relationship with minimum contract evidence. */
export class WorkLeaveRecordRelationshipDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: CONTRACT_EVIDENCE_KINDS })
  @IsIn(CONTRACT_EVIDENCE_KINDS)
  contract_evidence_kind!: (typeof CONTRACT_EVIDENCE_KINDS)[number];

  @ApiProperty({
    description: 'Typed reference; files are disabled (OWNER-FILE-001)',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  contract_evidence_ref!: string;

  @ApiProperty({ example: '2026-01-05' })
  @Matches(DAY)
  starts_on!: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @Matches(DAY)
  ends_on?: string;
}

/** FR-001: a new effective term version under compare-and-swap. */
export class WorkLeaveChangeTermsDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  employment_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    description: 'Base version the edit was made against (0 = none yet)',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({ example: '2026-02-01' })
  @Matches(DAY)
  effective_from!: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  schedule_ref?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location_ref?: string;

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Reference only; no amount is stored here',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  compensation_ref?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  benefits_ref?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ enum: NOTICE_REQUIREMENTS })
  @IsIn(NOTICE_REQUIREMENTS)
  notice_requirement!: (typeof NOTICE_REQUIREMENTS)[number];

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Version this one corrects',
  })
  @IsOptional()
  @IsUUID()
  corrects_version_id?: string;
}

/** FR-001: bind notice/acceptance to the exact version. */
export class WorkLeaveNoticeAcknowledgementDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: NOTICE_KINDS })
  @IsIn(NOTICE_KINDS)
  kind!: (typeof NOTICE_KINDS)[number];
}

export class WorkLeaveVersionPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    maximum: 2147483647,
    description: 'Return versions below this number',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  before_version?: number;
}

export class WorkLeaveShiftDto {
  @ApiProperty({
    minimum: 1,
    maximum: 7,
    description: 'ISO weekday, 1 = Monday',
  })
  @IsInt()
  @Min(1)
  @Max(7)
  day_of_week!: number;

  @ApiProperty({ example: '07:30' })
  @Matches(HHMM)
  starts_local!: string;

  @ApiProperty({ example: '15:30' })
  @Matches(HHMM)
  ends_local!: string;
}

/** FR-003: a draft schedule version (planned work only). */
export class WorkLeaveDraftScheduleDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    description: 'Latest schedule version the draft is based on (0 = none)',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({ example: '2026-03-02' })
  @Matches(DAY)
  effective_from!: string;

  @ApiProperty()
  @IsBoolean()
  notice_required!: boolean;

  @ApiPropertyOptional({ maxLength: 200 })
  @ValidateIf((o: WorkLeaveDraftScheduleDto) => o.notice_required === true)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  notice_ref?: string;

  @ApiProperty({ type: [WorkLeaveShiftDto] })
  @ValidateNested({ each: true })
  @Type(() => WorkLeaveShiftDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(21)
  shifts!: WorkLeaveShiftDto[];
}

export class WorkLeaveIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
