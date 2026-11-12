import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CONDUCT_PARTITIONS } from '../conduct/conduct-disclosure.policy';

/**
 * Feature 60 conduct read contracts (FR-008, FR-005, FR-010, US-60.3, US-60.4).
 * Lists are keyset-paginated: default 25, at most 100 per page. The wire shape
 * matches apps/portal/src/lib/api/disciplinary/conduct.ts exactly; added fields
 * are additive.
 */
export const CONDUCT_DEFAULT_PAGE = 25;
export const CONDUCT_MAX_PAGE = 100;

export class ConductKeysetQueryDto {
  @ApiPropertyOptional({
    description: 'Opaque keyset cursor from the previous page',
    maxLength: 2048,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cursor?: string;

  @ApiPropertyOptional({
    description: 'Page size (default 25, at most 100)',
    minimum: 1,
    maximum: CONDUCT_MAX_PAGE,
    default: CONDUCT_DEFAULT_PAGE,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(CONDUCT_MAX_PAGE)
  limit?: number;
}

export class ConductCaseSummaryDto {
  @ApiProperty({ format: 'uuid' })
  incident_id!: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  allegation_id!: string | null;

  @ApiProperty({
    description: 'Learner-facing status; an allegation is never a finding',
    example: 'allegation',
  })
  learner_status!: string;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  reported_at!: string | null;

  @ApiProperty({ enum: CONDUCT_PARTITIONS, isArray: true })
  granted_partitions!: string[];

  @ApiProperty({
    enum: CONDUCT_PARTITIONS,
    isArray: true,
    description: 'Withheld partitions by class name only, never content',
  })
  withheld_partitions!: string[];
}

export class ConductCasePageDto {
  @ApiProperty({ type: [ConductCaseSummaryDto] })
  items!: ConductCaseSummaryDto[];

  @ApiProperty({ nullable: true, type: String })
  next_cursor!: string | null;
}

export class ConductWitnessStatementItemDto {
  @ApiProperty({ format: 'uuid' })
  hearing_id!: string;

  @ApiProperty({ description: 'School-local hearing day (YYYY-MM-DD)' })
  hearing_date!: string;

  @ApiProperty({
    description: 'Witness statements recorded on the hearing',
    nullable: true,
    type: 'object',
    additionalProperties: true,
  })
  statements!: unknown;
}

export class ConductWitnessStatementPageDto {
  @ApiProperty({ format: 'uuid' })
  case_id!: string;

  @ApiProperty({
    description: 'Witness note recorded at intake (legacy free text)',
    nullable: true,
    type: String,
  })
  incident_witnesses!: string | null;

  @ApiProperty({ type: [ConductWitnessStatementItemDto] })
  items!: ConductWitnessStatementItemDto[];

  @ApiProperty({ nullable: true, type: String })
  next_cursor!: string | null;
}

export class ConductHearingReceiptViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    enum: [
      'notice_delivered',
      'accommodation_required',
      'accommodation_provided',
      'participant_present',
      'absence_recorded',
    ],
  })
  receipt_kind!: string;

  @ApiProperty({
    enum: ['learner', 'advocate', 'guardian'],
    nullable: true,
    type: String,
  })
  party_role!: string | null;

  @ApiProperty()
  accessible!: boolean;

  @ApiProperty({
    description: 'School-local day (YYYY-MM-DD)',
    nullable: true,
    type: String,
  })
  delivered_on!: string | null;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

export class ConductHearingFairProcessDto {
  @ApiProperty({ format: 'uuid' })
  hearing_id!: string;

  @ApiProperty({ description: 'School-local hearing day (YYYY-MM-DD)' })
  hearing_date!: string;

  @ApiProperty()
  is_final!: boolean;

  @ApiProperty({ type: [ConductHearingReceiptViewDto] })
  receipts!: ConductHearingReceiptViewDto[];

  @ApiProperty({
    description: 'True when more than 100 receipts exist (oldest 100 shown)',
  })
  receipts_truncated!: boolean;

  @ApiProperty({
    description: 'An advocate is recorded present on this hearing',
  })
  advocate_present!: boolean;

  @ApiProperty({
    description: 'Approved fair-process exception id, or null',
    nullable: true,
    type: String,
  })
  approved_exception_id!: string | null;

  @ApiProperty({ minimum: 0 })
  allegations_total!: number;

  @ApiProperty({ minimum: 0 })
  allegations_decided!: number;

  @ApiProperty({
    description: 'Whether the finalize gates would currently admit the hearing',
  })
  finalize_allowed!: boolean;

  @ApiProperty({
    description: 'Gate code of the first refusal, or null when allowed',
    nullable: true,
    type: String,
  })
  finalize_refusal_code!: string | null;

  @ApiProperty({
    description: 'Plain-language refusal reason, or null when allowed',
    nullable: true,
    type: String,
  })
  finalize_refusal_reason!: string | null;
}
