import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches, MaxLength } from 'class-validator';
import { PAYROLL_AMOUNT_PATTERN } from '../payroll/payroll-money';

export const PAYROLL_CORRECTION_KINDS = [
  'LATE_RETURN',
  'RETROACTIVE_RULE',
  'OFF_CYCLE',
] as const;

export class PayrollCorrectionDto {
  @ApiProperty({
    description:
      'Replay key (intent_id): a retried correction returns the version it already created',
  })
  @IsString()
  @MaxLength(128)
  @Matches(/^[^|]+$/)
  intentId!: string;

  @ApiProperty({ enum: PAYROLL_CORRECTION_KINDS })
  @IsIn(PAYROLL_CORRECTION_KINDS)
  kind!: (typeof PAYROLL_CORRECTION_KINDS)[number];

  @ApiProperty({
    example: '-25.00',
    description:
      'Exact signed decimal change to the approved net, at the run currency minor units',
  })
  @IsString()
  @Matches(PAYROLL_AMOUNT_PATTERN)
  deltaNet!: string;
}
