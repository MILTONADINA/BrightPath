import {
  IsString,
  IsOptional,
  IsEmail,
  IsInt,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Owner-editable organization profile fields. Maps 1:1 to the `organizations`
 * table columns the Organization Settings page surfaces. tenant_id / id are
 * never accepted from the body — they are derived server-side.
 */
export class UpdateOrganizationDto {
  @ApiPropertyOptional({ description: 'Organization name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({
    description: 'Organization code / registration number',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  code?: string;

  // organizations.address is an unbounded text column; cap free-text.
  @ApiPropertyOptional({ description: 'Street address' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  address?: string;

  @ApiPropertyOptional({ description: 'City' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ description: 'Postal code' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  postal_code?: string;

  @ApiPropertyOptional({ description: 'Contact phone number' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  // @IsEmail validates shape but does not bound length; column is VarChar(255).
  @ApiPropertyOptional({ description: 'Contact email address' })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional({ description: 'Website URL' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  website?: string;

  @ApiPropertyOptional({ description: 'Primary contact / principal name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  principal_name?: string;

  @ApiPropertyOptional({ description: 'Year established' })
  @IsOptional()
  @IsInt()
  @Min(1800)
  @Max(2100)
  established_year?: number;
}
