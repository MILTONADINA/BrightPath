import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsBoolean,
  MaxLength,
  Length,
} from 'class-validator';
import { IsCanonicalCurrencyCode } from '../../common/canonical-currency.decorator';

/**
 * Body for POST /platform/tenants (platform-admin only). The slug is derived
 * server-side from the name when not supplied; tenants are global rows (no
 * tenant_id scoping — this is the platform creating new tenants).
 */
export class CreateTenantDto {
  @ApiProperty({ description: 'Tenant name', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ description: 'Tenant type', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string;

  @ApiPropertyOptional({
    description: 'Institution level (mapped to type when type omitted)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  institution_level?: string;

  @ApiPropertyOptional({
    description: 'URL slug (derived from name if omitted)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  slug?: string;

  @ApiProperty({ description: 'ISO country code', minLength: 2, maxLength: 2 })
  @IsString()
  @Length(2, 2)
  country_code!: string;

  @ApiPropertyOptional({ description: 'Currency code', maxLength: 3 })
  @IsOptional()
  @IsCanonicalCurrencyCode()
  currency?: string;

  @ApiPropertyOptional({ description: 'Subscription tier', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  tier?: string;

  @ApiPropertyOptional({ description: 'Subdomain', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  subdomain?: string;

  @ApiPropertyOptional({ description: 'Custom domain', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  custom_domain?: string;

  @ApiPropertyOptional({ description: 'Active flag' })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
