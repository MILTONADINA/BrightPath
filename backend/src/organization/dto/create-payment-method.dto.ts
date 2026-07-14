import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Body for POST /organization/billing/payment-methods.
 *
 * The portal posts the full PaymentMethod shape minus id/created_at, which
 * includes `tenant_id`. The tenant is ALWAYS derived from the JWT server-side;
 * any `tenant_id` in the body is accepted only so the global
 * forbidNonWhitelisted pipe does not 400 the payload, and is otherwise ignored.
 * `last_four`/`brand`/`expiry_*` back real (nullable) columns on
 * `tenant_payment_methods`.
 */
export class CreatePaymentMethodDto {
  @ApiPropertyOptional({
    description: 'Ignored — tenant is taken from the JWT',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiProperty({ enum: ['card', 'bank_transfer', 'mpesa'] })
  @IsIn(['card', 'bank_transfer', 'mpesa'])
  type!: 'card' | 'bank_transfer' | 'mpesa';

  @ApiPropertyOptional({ description: 'Make this the default method' })
  @IsOptional()
  @IsBoolean()
  is_default?: boolean;

  @ApiPropertyOptional({ description: 'Last four digits', maxLength: 4 })
  @IsOptional()
  @IsString()
  @MaxLength(4)
  last_four?: string;

  @ApiPropertyOptional({ description: 'Card/wallet brand', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  brand?: string;

  @ApiPropertyOptional({ description: 'Expiry month (1-12)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  expiry_month?: number;

  @ApiPropertyOptional({ description: 'Expiry year (4-digit)' })
  @IsOptional()
  @IsInt()
  @Min(2000)
  @Max(2100)
  expiry_year?: number;
}
