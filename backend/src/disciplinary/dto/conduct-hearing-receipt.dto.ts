import { IsBoolean, IsIn, IsOptional, IsUUID, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * FR-006 / US-60.4: a recorded hearing receipt. The global ValidationPipe runs
 * with whitelist + forbidNonWhitelisted, so tenant_id, status or finding fields
 * are refused with 400 before any service runs.
 */
export class CreateHearingReceiptDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay with it yields one receipt',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'What the receipt evidences',
    enum: [
      'notice_delivered',
      'accommodation_required',
      'accommodation_provided',
      'participant_present',
      'absence_recorded',
    ],
  })
  @IsIn([
    'notice_delivered',
    'accommodation_required',
    'accommodation_provided',
    'participant_present',
    'absence_recorded',
  ])
  receipt_kind!: string;

  @ApiPropertyOptional({
    description: 'Party named by presence or absence receipts',
    enum: ['learner', 'advocate', 'guardian'],
  })
  @IsOptional()
  @IsIn(['learner', 'advocate', 'guardian'])
  party_role?: string;

  @ApiPropertyOptional({
    description: 'Whether the notice was delivered in an accessible format',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  accessible?: boolean;

  @ApiPropertyOptional({
    description: 'School-local day the notice was delivered (YYYY-MM-DD)',
    example: '2026-11-10',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  delivered_on?: string;
}
