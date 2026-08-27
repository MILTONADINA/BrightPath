import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';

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

  @ApiProperty({ example: '5000.00', type: String })
  @IsExactMoney({ min: '0.01', max: '100000000' })
  amount!: string;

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
    example: '5000.00',
    description: 'Exact decimal major-unit refund amount',
    type: String,
  })
  @IsOptional()
  // payments.amount is Decimal(15,2): permit a legitimate sub-unit refund
  // (for example USD 0.50) while rejecting precision the ledger cannot store.
  @IsExactMoney({ min: '0.01', max: '100000000' })
  amount?: string;
}

/**
 * Portal `POST /payments/bank/initiate` body (BankProvider.initiate). A bank
 * transfer records the payer's INTENT to pay a specific invoice by manual bank
 * deposit — no external gateway call; a pending payments row is written for
 * later reconciliation. Security mirrors the momo flow: `payment_reference` is
 * the tenant-scoped INVOICE id (the portal's `reference` field is the invoice id
 * across every gateway), the amount is validated against the invoice balance
 * server-side, `student_id` is DERIVED from the invoice (never client-supplied),
 * a PARENT/STUDENT caller must be linked to that student, and the JWT tenant
 * always wins — `tenant_id`/`currency`/`metadata` are accepted (forbidNonWhitelisted)
 * but IGNORED.
 */
export class BankInitiateDto {
  @ApiProperty({ description: 'Tenant-scoped invoice id to pay' })
  @IsNotEmpty()
  @IsUUID()
  payment_reference!: string;

  @ApiProperty({
    example: '5000.00',
    description: 'Exact decimal major-unit amount (<= balance)',
    type: String,
  })
  @IsExactMoney({ min: '0.01', max: '100000000' })
  amount!: string;

  @ApiProperty({ example: 'bank_transfer' })
  @IsIn(['bank_transfer'])
  payment_method!: string;

  @ApiPropertyOptional({ description: 'Ignored — invoice currency wins' })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string;

  @ApiPropertyOptional({ description: 'Ignored — JWT tenant wins' })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ description: 'Ignored — anchor is server-derived' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
