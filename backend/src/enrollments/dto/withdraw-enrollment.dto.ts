import {
  IsString,
  IsNotEmpty,
  IsOptional,
  Matches,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WithdrawEnrollmentDto {
  @ApiProperty({ description: 'Reason for withdrawal', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  @Matches(/\S/, { message: 'reason must not be blank' })
  reason!: string;

  @ApiPropertyOptional({
    description:
      'Date the withdrawal takes effect (YYYY-MM-DD, tenant-local calendar day). Defaults to today. Must not be after today.',
    format: 'date',
    example: '2026-11-09',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'effective_date must be a calendar date in YYYY-MM-DD form',
  })
  effective_date?: string;
}
