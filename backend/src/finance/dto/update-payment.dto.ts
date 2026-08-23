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

/**
 * Whitelisted payment statuses — MUST match the DB CHECK chk_payments_status
 * (migration 20260216000001) exactly, or an accepted-but-unpersistable value
 * raises Postgres 23514 (surfaced as an unhandled 500). R70: the prior set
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
  'refunded',
  'verified',
] as const;

/**
 * Partial update of a payment (status corrections, reference back-fill, etc).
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

  @ApiPropertyOptional({ description: 'Payment method', example: 'mpesa' })
  @IsOptional()
  @IsString()
  // Matches payments.payment_method VarChar(50) — overlong → 400, not DB 500.
  @MaxLength(50)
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

  @ApiPropertyOptional({ description: 'Free-text notes' })
  @IsOptional()
  @IsString()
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
