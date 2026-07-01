import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsEmail,
  IsInt,
  MaxLength,
  Min,
  Max,
  ValidateIf,
} from 'class-validator';

/**
 * Body for PATCH /organization/schools/:id. A "school" is an `organizations`
 * row in the caller's tenant. Branding (logo_url, motto) is written into the
 * org `settings` JSON, not as columns. tenant_id is never accepted here — it is
 * derived from the JWT in the service.
 */
export class UpdateOrgSchoolDto {
  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  postal_code?: string;

  @ApiPropertyOptional({ maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  // Treat empty string as absent — @IsOptional only skips null/undefined, so a
  // cleared email field would otherwise reach @IsEmail('') and 400.
  @ValidateIf((o) => o.email !== '')
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  website?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  principal_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1800)
  @Max(2200)
  established_year?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({
    description: 'Branding logo URL (stored in settings)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  logo_url?: string;

  @ApiPropertyOptional({ description: 'School motto (stored in settings)' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  motto?: string;
}
