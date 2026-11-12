import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';

/**
 * FR-020: an exact-money fee obligation. amount is a decimal string (never a number
 * or Boolean); the service checks its scale against minor_unit_exponent.
 */
export class RecordTranscriptFeeDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({
    example: '500.00',
    description:
      'Exact non-negative decimal string within the currency minor unit',
  })
  @IsString()
  @Matches(/^(0|[1-9][0-9]*)(\.[0-9]{1,3})?$/)
  amount!: string;

  @ApiProperty({
    example: 'KES',
    description: 'ISO 4217 alphabetic currency code',
  })
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @ApiProperty({
    minimum: 0,
    maximum: 3,
    description: 'Minor-unit decimal places from the approved schedule',
  })
  @IsInt()
  @Min(0)
  @Max(3)
  minor_unit_exponent!: number;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description:
      'Approved fee schedule version; must exceed the superseded version',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  schedule_version!: number;
}

/** FR-020: asks whether retrieval of a transcript is a protected right (never fee-gated). */
export class RetrievalAccessQueryDto {
  @ApiProperty({
    enum: ['true', 'false'],
    description:
      "true when the requester holds a protected right (for example the learner's own record)",
  })
  @IsIn(['true', 'false'])
  protected_right!: 'true' | 'false';
}
