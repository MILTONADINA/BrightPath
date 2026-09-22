import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Matches } from 'class-validator';

export class InitiateSubscriptionStripePaymentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  invoice_id!: string;
}

export class InitiateSubscriptionMpesaPaymentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  invoice_id!: string;

  @ApiProperty({ example: '254712345678' })
  @IsString()
  @Matches(/^(?:\+?254|0)(?:7|1)\d{8}$/, {
    message: 'phone_number must be a valid Kenyan M-Pesa number',
  })
  phone_number!: string;
}

export class SubscriptionStripeIntentResponseDto {
  @ApiProperty()
  success!: true;

  @ApiProperty()
  payment_intent_id!: string;

  @ApiProperty()
  client_secret!: string;

  @ApiProperty({ example: 'pk_live_...' })
  publishable_key!: string;
}

export class SubscriptionMpesaInitiationResponseDto {
  @ApiProperty()
  success!: true;

  @ApiProperty()
  checkout_request_id!: string;

  @ApiProperty()
  merchant_request_id!: string;

  @ApiProperty()
  message!: string;
}
