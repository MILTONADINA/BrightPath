import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsObject, MaxLength } from 'class-validator';
import { IsIanaTimezone } from '../../common/decorators/is-iana-timezone.decorator';
import { IsCanonicalCurrencyCode } from '../../common/canonical-currency.decorator';

/**
 * Body for PATCH /settings/tenants — updates the CALLER'S OWN tenant
 * localization (timezone / currency / free-form settings). The tenant id is
 * always taken from the JWT; there is deliberately no id field in the body so a
 * caller can never patch another tenant.
 */
export class UpdateTenantLocalizationDto {
  @ApiPropertyOptional({ description: 'IANA timezone, e.g. "Africa/Nairobi".' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsIanaTimezone()
  timezone?: string;

  @ApiPropertyOptional({ description: 'ISO 4217 currency code, e.g. "KES".' })
  @IsOptional()
  @IsCanonicalCurrencyCode()
  currency?: string;

  @ApiPropertyOptional({ description: 'Free-form tenant settings (merged).' })
  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
}
