import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsEmail,
  IsInt,
  MaxLength,
  MinLength,
  Min,
  Max,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

/**
 * Editable school preferences persisted into the org `settings` JSON under a
 * nested `preferences` key (the same JSON blob as logo_url/motto). These map to
 * the Academic / System / Communication controls on the portal SchoolSettings
 * page. Every field is optional so partial saves merge cleanly.
 */
export class SchoolPreferencesDto {
  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  academic_year?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 12 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  terms_per_year?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allow_online_payments?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allow_parent_portal?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allow_student_self_registration?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  require_email_verification?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enable_sms?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enable_email?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enable_whatsapp?: boolean;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  default_language?: string;
}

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

  /**
   * FR-016: required with `name`. The rename appends a version only when this
   * equals the current latest version (compare-and-set); a stale value is 409.
   */
  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  base_version?: number;

  /** FR-016: stable per rename; a replay with the same intent returns the same version. */
  @ApiPropertyOptional({ minLength: 16, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MinLength(16)
  @MaxLength(200)
  intent_id?: string;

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
  @ValidateIf((o: UpdateOrgSchoolDto) => o.email !== '')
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

  @ApiPropertyOptional({
    type: SchoolPreferencesDto,
    description:
      'Academic/System/Communication preferences (stored in settings JSON)',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => SchoolPreferencesDto)
  preferences?: SchoolPreferencesDto;
}
