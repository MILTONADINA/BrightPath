import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Payment-receipt verification statuses. A free-form status would let a caller
 * flip a `payments` row to any string (incl. a money-received state) without the
 * invoice ever being credited — so the accepted set is whitelisted (R4-18).
 * 'completed' is the only money-received state; when chosen, verifyReceipt
 * credits the linked invoice via creditInvoice().
 */
export const RECEIPT_VERIFICATION_STATUSES = [
  'verified',
  'rejected',
  'flagged',
  'pending',
  'completed',
  'failed',
] as const;

/**
 * Mark a payment receipt as verified / rejected. A "receipt" is a row in the
 * `payments` table (it carries the receipt_number). tenant is from the JWT.
 */
export class VerifyReceiptStatusDto {
  @ApiProperty({
    description: 'New verification status',
    enum: RECEIPT_VERIFICATION_STATUSES,
    example: 'verified',
  })
  @IsString()
  @MaxLength(50)
  @IsIn(RECEIPT_VERIFICATION_STATUSES)
  status!: string;

  @ApiPropertyOptional({ description: 'Verification notes' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({ description: 'Verifier user id (audit only)' })
  @IsOptional()
  @IsUUID()
  verifiedBy?: string;
}
