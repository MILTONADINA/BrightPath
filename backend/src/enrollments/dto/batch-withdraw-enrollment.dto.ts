import {
  IsArray,
  IsString,
  IsUUID,
  IsNotEmpty,
  MaxLength,
  ArrayNotEmpty,
  ArrayMaxSize,
  Matches,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class BatchWithdrawEnrollmentDto {
  @ApiProperty({
    description: 'List of enrollment IDs to withdraw',
    type: [String],
    format: 'uuid',
    maxItems: 100,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  enrollmentIds!: string[];

  @ApiProperty({ description: 'Reason for withdrawal', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  @Matches(/\S/, { message: 'reason must not be blank' })
  reason!: string;

  // FR-009: every withdrawal path binds an explicit effective period. The
  // caller supplies the day; there is no server default.
  @ApiProperty({
    description:
      'Date the withdrawals take effect (YYYY-MM-DD, tenant-local calendar day). Required for every item; there is no server default. Must not be after today.',
    format: 'date',
    example: '2026-11-09',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'effective_date must be a calendar date in YYYY-MM-DD form',
  })
  effective_date!: string;

  // The intent id names this batch decision in the audit trail (FR-009 audit
  // obligation: reason, policy version and intent id on every withdrawal).
  @ApiProperty({
    description:
      'Client intent id for this batch (UUID v4). Recorded on every withdrawal audit fact.',
    format: 'uuid',
  })
  @IsUUID('4')
  intent_id!: string;
}
