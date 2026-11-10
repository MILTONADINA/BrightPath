import { IsString, IsNotEmpty, Matches, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class WithdrawEnrollmentDto {
  @ApiProperty({ description: 'Reason for withdrawal', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  @Matches(/\S/, { message: 'reason must not be blank' })
  reason!: string;

  // FR-009: every transition binds an explicit effective period. The caller
  // supplies the day; there is no server default.
  @ApiProperty({
    description:
      'Date the withdrawal takes effect (YYYY-MM-DD, tenant-local calendar day). Required; there is no server default. Must not be after today.',
    format: 'date',
    example: '2026-11-09',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'effective_date must be a calendar date in YYYY-MM-DD form',
  })
  effective_date!: string;
}
