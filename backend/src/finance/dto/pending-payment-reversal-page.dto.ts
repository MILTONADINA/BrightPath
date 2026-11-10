import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentReversalResponseDto } from './payment-reversal-response.dto';

/**
 * A requested reversal in an approver's queue. invoice_currency is the currency
 * of the invoice the reversal would debit; it is shown beside the amount and is
 * never summed with other requests.
 */
export class PendingPaymentReversalDto extends PaymentReversalResponseDto {
  @ApiProperty({ format: 'uuid', type: String, nullable: true })
  invoice_id!: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'KES',
    minLength: 3,
    maxLength: 3,
  })
  invoice_currency!: string | null;
}

export class PendingPaymentReversalPageDto {
  @ApiProperty({ type: () => [PendingPaymentReversalDto] })
  items!: PendingPaymentReversalDto[];

  @ApiProperty({ description: 'Requests the caller may decide in scope' })
  total!: number;

  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty({ minimum: 0 })
  offset!: number;
}
