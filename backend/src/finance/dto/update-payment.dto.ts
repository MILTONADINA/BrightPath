import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsNumber,
  IsUUID,
  IsDateString,
  IsObject,
  Min,
  Max,
} from 'class-validator';

/**
 * Partial update of a payment (status corrections, reference back-fill, etc).
 * tenant_id is never accepted from the body — it is derived from the JWT.
 */
export class UpdatePaymentDto {
  @ApiPropertyOptional({ description: 'Payment amount', example: 5000 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10000000)
  amount?: number;

  @ApiPropertyOptional({ description: 'Payment status', example: 'completed' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Payment method', example: 'mpesa' })
  @IsOptional()
  @IsString()
  payment_method?: string;

  @ApiPropertyOptional({ description: 'External payment reference' })
  @IsOptional()
  @IsString()
  payment_reference?: string;

  @ApiPropertyOptional({ description: 'Receipt number' })
  @IsOptional()
  @IsString()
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
