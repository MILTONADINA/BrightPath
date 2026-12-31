import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import {
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { WITHDRAW_REASON_CODES } from '../../common/graph-domain-persistence-policy-helper';

/**
 * BP-PROGRESSION-WITHDRAW-001 / Failure Modes row "Withdrawal reason or date
 * wrong": a correction APPENDS a linked fact; the prior exit is never edited.
 *
 * OPEN QUESTION (feature 14): neither the feature spec nor BLUEPRINT.md names
 * the correction route, its table or its exact body. This DTO is the minimal
 * validated shape for the registered-but-disabled route; it carries only the
 * fields a withdrawal itself carries (effective time, reason code, optional
 * minimal reason text) plus the intent id. No allegation, exclusion, exit
 * interview, score, attendance or balance input exists.
 */
export class EnrolmentExitCorrectionDto {
  @ApiPropertyOptional({
    description:
      'Corrected effective instant, ISO 8601 with an explicit offset (not in the future)',
    example: '2026-11-03T08:00:00+03:00',
  })
  @IsOptional()
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/, {
    message: 'effective_at must carry an explicit UTC offset',
  })
  effective_at?: string;

  @ApiPropertyOptional({
    enum: WITHDRAW_REASON_CODES,
    description:
      'Corrected reason code; a correction can never turn a voluntary withdrawal into an involuntary exclusion',
  })
  @IsOptional()
  @IsIn(WITHDRAW_REASON_CODES)
  reason_code?: (typeof WITHDRAW_REASON_CODES)[number];

  @ApiPropertyOptional({
    description: 'Corrected optional minimal reason; never required',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason_text?: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same result',
  })
  @CanonicalUuid()
  @IsUUID()
  intent_id!: string;
}

/** The appended correction fact, linked to the exit it corrects. */
export class EnrolmentExitCorrectionView {
  @ApiProperty({ format: 'uuid' })
  correction_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'The exit this correction links to',
  })
  corrects_exit_id!: string;

  @ApiProperty({ format: 'uuid' })
  enrolment_id!: string;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  effective_at!: string | null;

  @ApiPropertyOptional({
    type: String,
    enum: WITHDRAW_REASON_CODES,
    nullable: true,
  })
  reason_code!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  reason_text!: string | null;

  @ApiProperty({ format: 'date-time' })
  recorded_at!: string;
}
