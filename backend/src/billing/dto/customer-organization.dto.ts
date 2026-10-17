import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { IsCanonicalCurrencyCode } from '../../common/canonical-currency.decorator';

/**
 * Owner creates a customer organization with billing fields. tenant_id is the
 * owner's tenant from the JWT — never the body.
 */
export class CreateCustomerOrganizationDto {
  @ApiProperty({ description: 'Customer organization name' })
  @IsString()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ description: 'Billing contact email' })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  billing_contact_email?: string;

  @ApiPropertyOptional({ description: 'Billing contact phone' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  billing_contact_phone?: string;

  @ApiPropertyOptional({ description: 'ISO currency code', default: 'KES' })
  @IsOptional()
  @IsCanonicalCurrencyCode()
  currency?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

/**
 * Owner updates a customer organization. All fields optional; tenant_id stays
 * derived from the JWT and the id comes from the route, never the body.
 */
export class UpdateCustomerOrganizationDto extends PartialType(
  CreateCustomerOrganizationDto,
) {}
