import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsBoolean,
  MaxLength,
} from 'class-validator';
import { IsCanonicalCurrencyCode } from '../../common/canonical-currency.decorator';

export class CreateBankAccountDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  account_name!: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  account_number!: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  bank_name!: string;

  @ApiPropertyOptional({ description: 'Branch / bank code' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  bank_code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  swift_code?: string;

  @ApiPropertyOptional({ example: 'KES' })
  @IsOptional()
  @IsCanonicalCurrencyCode()
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_primary?: boolean;
}

/**
 * Partial update of an existing bank account. Every field is optional so the
 * onboarding form can correct one detail without resending the whole record.
 * `tenant_id` is never accepted from the client — it is re-derived from the JWT
 * and used to scope the row, so an id from another tenant simply is not found.
 */
export class UpdateBankAccountDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  account_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  account_number?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  bank_name?: string;

  @ApiPropertyOptional({ description: 'Branch / bank code' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  bank_code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  swift_code?: string;

  @ApiPropertyOptional({ example: 'KES' })
  @IsOptional()
  @IsCanonicalCurrencyCode()
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_primary?: boolean;
}
