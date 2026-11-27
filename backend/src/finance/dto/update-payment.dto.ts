import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsUUID,
  IsDateString,
  IsObject,
  IsIn,
  MaxLength,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';
import { PAYMENT_RESPONSE_METHODS } from './payment-response-vocabulary';

/**
 * Whitelisted correction statuses — every value MUST be a subset of DB CHECK
 * chk_payments_status, or an accepted-but-unpersistable value raises Postgres
 * 23514. R70: the prior set
 * advertised 'paid'/'rejected'/'flagged', none of which the CHECK permits — a
 * finance user sending those documented values got an opaque 500. 'completed'
 * is the payment money-received state (isMoneyReceived / contributesToInvoice);
 * 'paid' is an INVOICE status, never a payment status here.
 */
export const PAYMENT_UPDATE_STATUSES = [
  'pending',
  'completed',
  'failed',
  'cancelled',
  'verified',
] as const;

/**
 * Partial update of a payment (status corrections, reference back-fill, etc).
 * `refunded` is intentionally absent: that financial event may be authored
 * only by the dedicated refund workflow, which preserves approval/evidence and
 * provider state before reversing invoice credit.
 * tenant_id is never accepted from the body — it is derived from the JWT.
 */
export class UpdatePaymentDto {
  @ApiPropertyOptional({
    description: 'Exact decimal payment amount',
    example: '5000.00',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '1', max: '10000000' })
  amount?: string;

  @ApiPropertyOptional({
    description: 'Payment status',
    example: 'completed',
    enum: PAYMENT_UPDATE_STATUSES,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @IsIn(PAYMENT_UPDATE_STATUSES)
  status?: string;

  @ApiPropertyOptional({
    description: 'Payment method',
    example: 'mpesa',
    enum: PAYMENT_RESPONSE_METHODS,
  })
  @IsOptional()
  @IsString()
  // Matches payments.payment_method VarChar(50) — overlong → 400, not DB 500.
  @MaxLength(50)
  @IsIn(PAYMENT_RESPONSE_METHODS)
  payment_method?: string;

  @ApiPropertyOptional({ description: 'External payment reference' })
  @IsOptional()
  @IsString()
  // Matches payments.payment_reference VarChar(255).
  @MaxLength(255)
  payment_reference?: string;

  @ApiPropertyOptional({ description: 'Receipt number' })
  @IsOptional()
  @IsString()
  // Matches payments.receipt_number VarChar(100).
  @MaxLength(100)
  receipt_number?: string;

  @ApiPropertyOptional({ description: 'Associated invoice UUID' })
  @IsOptional()
  @IsUUID()
  invoice_id?: string;

  @ApiPropertyOptional({ description: 'Payment date (ISO)' })
  @IsOptional()
  @IsDateString()
  payment_date?: string;

  @ApiPropertyOptional({ description: 'Free-text notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({
    description: 'Opaque gateway/refund metadata stored on the payment',
    type: 'object',
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
