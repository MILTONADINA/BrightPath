import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

/** Optional status filter for the bank-transfer review list. */
export class ListBankTransfersQueryDto {
  @ApiPropertyOptional({ description: 'Filter by request status' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}

/** Verify / reject a bank-transfer request; optional reviewer notes. */
export class VerifyBankTransferDto {
  @ApiPropertyOptional({ description: 'Reviewer notes' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

/**
 * Append-only payment audit event written after a bank-transfer review.
 * Money is validated as a number then stored as Decimal(15,2); tenant_id +
 * created_by come from the JWT, never the body.
 */
export class CreatePaymentEventDto {
  @ApiProperty({ description: 'e.g. subscription' })
  @IsString()
  @MaxLength(50)
  payment_type!: string;

  @ApiProperty({ description: 'e.g. bank_transfer' })
  @IsString()
  @MaxLength(50)
  payment_method!: string;

  @ApiProperty({ description: 'Amount (>= 0)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount!: number;

  @ApiProperty({ description: 'ISO currency code' })
  @IsString()
  @MaxLength(3)
  currency!: string;

  @ApiProperty({ enum: ['completed', 'failed', 'pending'] })
  @IsString()
  @IsIn(['completed', 'failed', 'pending'])
  status!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  transaction_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
