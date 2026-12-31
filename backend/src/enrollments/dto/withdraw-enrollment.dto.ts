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
 * BP-PROGRESSION-WITHDRAW-001 (feature 14, API Requirements): the existing
 * `POST /enrollments/:id/withdraw` carries an explicit effective time, a reason
 * code, an OPTIONAL minimal reason text and the body `intent_id`. Voluntary
 * withdrawal never requires a reason text (BLUEPRINT 7.6).
 */
export class WithdrawEnrollmentDto {
  @ApiProperty({
    description:
      'Effective instant of the withdrawal, ISO 8601 with an explicit offset (not in the future)',
    example: '2026-11-10T08:00:00+03:00',
  })
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/, {
    message: 'effective_at must carry an explicit UTC offset',
  })
  effective_at!: string;

  @ApiProperty({
    enum: WITHDRAW_REASON_CODES,
    description:
      'Withdrawal reason code; involuntary exclusion is not a withdrawal and stays disabled',
  })
  @IsIn(WITHDRAW_REASON_CODES)
  reason_code!: (typeof WITHDRAW_REASON_CODES)[number];

  @ApiPropertyOptional({
    description: 'Optional minimal reason; never required',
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
