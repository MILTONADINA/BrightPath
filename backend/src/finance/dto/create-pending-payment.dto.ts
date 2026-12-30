import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';

/**
 * Create a pending payment placeholder for an online payment intent
 * (Stripe/mobile-money) before the gateway callback confirms it.
 */
export class CreatePendingPaymentDto {
  @ApiProperty({ description: 'Invoice the payment is against' })
  @IsNotEmpty()
  @IsUUID()
  invoiceId!: string;

  @ApiProperty({
    description: 'Exact decimal payment amount',
    example: '5000.00',
    type: String,
  })
  @IsNotEmpty()
  @IsExactMoney({ min: '0.01', max: '10000000' })
  amount!: string;

  @ApiProperty({
    description: 'Gateway payment-intent id (idempotency key)',
    maxLength: 255,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  paymentIntentId!: string;
}
