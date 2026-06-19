import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsUUID,
  Min,
  Max,
} from 'class-validator';

/**
 * Create a pending payment placeholder for an online payment intent
 * (Stripe/mobile-money) before the gateway callback confirms it.
 */
export class CreatePendingPaymentDto {
  @ApiProperty({ description: 'Invoice the payment is against' })
  @IsNotEmpty()
  @IsUUID()
  invoiceId!: string;

  @ApiProperty({ description: 'Payment amount', example: 5000 })
  @IsNotEmpty()
  // Money is stored to 2dp — reject sub-cent precision (mirrors create-payment).
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(10000000)
  amount!: number;

  @ApiProperty({ description: 'Gateway payment-intent id (idempotency key)' })
  @IsNotEmpty()
  @IsString()
  paymentIntentId!: string;
}
