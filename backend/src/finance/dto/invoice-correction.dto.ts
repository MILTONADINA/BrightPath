import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * Request a correction that reduces the amount owed on one invoice (BP-FIN-CORRECTION-001).
 * Refund, credit, waiver and discount events use this same record with a reason.
 */
export class RequestInvoiceCorrectionDto {
  @ApiProperty({
    type: String,
    example: '150.00',
    description:
      'Amount by which the invoice owed is reduced, exact decimal string with two places. Refused above the balance the preparer saw.',
  })
  @IsString()
  @Matches(/^(0|[1-9]\d{0,12})\.\d{2}$/)
  amount!: string;

  @ApiProperty({
    type: String,
    example: 'KES',
    description:
      'ISO 4217 currency of the correction; must equal the invoice currency.',
  })
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @ApiProperty({
    type: String,
    example: '1000.00',
    description:
      'The balance the preparer read. The correction is refused if the invoice balance has moved since (stale base).',
  })
  @IsString()
  @Matches(/^(0|[1-9]\d{0,12})\.\d{2}$/)
  base_balance!: string;

  @ApiProperty({
    type: String,
    minLength: 1,
    maxLength: 500,
    description:
      'Why the correction is needed. Required and kept with the record.',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  @Matches(/\S/, { message: 'reason must not be blank' })
  reason!: string;
}

/** Optional note an approver keeps with the decision. */
export class DecideInvoiceCorrectionDto {
  @ApiPropertyOptional({
    type: String,
    maxLength: 500,
    description: 'Optional note kept with the approval decision.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
