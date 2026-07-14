import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Portal `POST /payments/airtel/initiate` body (StripeGateway-style
 * PaymentGateway abstraction in the portal). Mirrors the Airtel gateway's
 * request exactly; `currency` and `student_id` are accepted (the global
 * ValidationPipe runs forbidNonWhitelisted, so unknown keys 400) but IGNORED —
 * the charge currency and student are DERIVED server-side from the tenant-scoped
 * invoice, never from the client body. `reference` is capped at 100 because the
 * momo initiator writes it to both payment_reference (VarChar 255) AND
 * receipt_number (VarChar 100) — the tighter column wins.
 */
export class AirtelInitiateDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsUUID()
  invoiceId!: string;

  @ApiProperty({ example: 'AIRTEL-1699887766' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  reference!: string;

  @ApiProperty({ example: '256772123456' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(20)
  phoneNumber!: string;

  @ApiProperty({ example: 5000 })
  @IsNumber()
  @Min(1)
  @Max(100_000_000)
  amount!: number;

  @ApiPropertyOptional({ description: 'Ignored — invoice currency wins' })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string;

  @ApiPropertyOptional({ description: 'Ignored — derived from the invoice' })
  @IsOptional()
  @IsUUID()
  student_id?: string;
}

/**
 * Portal `POST /payments/stripe/refund` body (StripeGateway.refund). The portal
 * always sends `transactionId` (our payments row id); `payment_intent_id` is the
 * Stripe PaymentIntent (may be null when the row has no reference) and `amount`
 * the major-unit amount to refund (omit for a full refund).
 */
export class StripeRefundDto {
  @ApiProperty({ description: 'The payments row id to refund' })
  @IsNotEmpty()
  @IsUUID()
  transactionId!: string;

  @ApiPropertyOptional({ description: 'Stripe PaymentIntent id (pi_…)' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  payment_intent_id?: string;

  @ApiPropertyOptional({
    example: 5000,
    description: 'Major-unit refund amount',
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100_000_000)
  amount?: number;
}
