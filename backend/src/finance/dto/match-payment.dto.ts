import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** Match a payment to an invoice (applies the payment's full amount). */
export class MatchPaymentDto {
  @ApiProperty({ description: 'Payment ID to match' })
  @IsUUID('4')
  paymentId!: string;

  @ApiProperty({ description: 'Invoice ID to apply the payment to' })
  @IsUUID('4')
  invoiceId!: string;
}
