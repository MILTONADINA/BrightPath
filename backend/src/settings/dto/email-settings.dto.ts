import {
  IsString,
  IsBoolean,
  IsOptional,
  IsInt,
  IsUUID,
  IsEmail,
  Min,
  Max,
  MaxLength,
  IsNotEmpty,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Email / SMTP integration settings. Persisted on the generic
 * `integration_settings` row (integration_type='email'); the SMTP payload is
 * stored as an encrypted JSON config and `smtp_password` is write-only (never
 * echoed on read, preserved when re-saved blank).
 *
 * `tenant_id` is accepted (the portal sends it) but IGNORED — the server always
 * derives the tenant from the authenticated user. Declared so the global
 * forbidNonWhitelisted ValidationPipe does not 400 the portal payload.
 */
export class UpsertEmailSettingsDto {
  @ApiPropertyOptional({ description: 'Ignored — tenant derived server-side' })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiProperty({
    description: 'Email provider',
    maxLength: 100,
    example: 'smtp',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  provider!: string;

  @ApiPropertyOptional({ description: 'SMTP host', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  smtp_host?: string;

  @ApiPropertyOptional({ description: 'SMTP port', minimum: 1, maximum: 65535 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  smtp_port?: number;

  @ApiPropertyOptional({ description: 'SMTP username', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  smtp_username?: string;

  @ApiPropertyOptional({
    description: 'SMTP password (write-only)',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  smtp_password?: string;

  @ApiPropertyOptional({ description: 'From email address', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  from_email?: string;

  @ApiPropertyOptional({ description: 'From display name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  from_name?: string;

  @ApiPropertyOptional({ description: 'Use STARTTLS' })
  @IsOptional()
  @IsBoolean()
  use_tls?: boolean;

  @ApiPropertyOptional({ description: 'Use implicit SSL' })
  @IsOptional()
  @IsBoolean()
  use_ssl?: boolean;

  @ApiPropertyOptional({ description: 'Whether email delivery is enabled' })
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}

/**
 * Connection-test payload for `POST /settings/integrations/email/test`.
 * Validates the SMTP configuration shape; `tenant_id` is accepted and ignored.
 */
export class TestEmailConnectionDto {
  @ApiPropertyOptional({ description: 'Ignored — tenant derived server-side' })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiPropertyOptional({ description: 'SMTP host', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  smtp_host?: string;

  @ApiPropertyOptional({ description: 'SMTP port', minimum: 1, maximum: 65535 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  smtp_port?: number;

  @ApiPropertyOptional({ description: 'SMTP username', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  smtp_username?: string;

  @ApiPropertyOptional({ description: 'SMTP password', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  smtp_password?: string;

  @ApiPropertyOptional({ description: 'From email address', maxLength: 255 })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  from_email?: string;

  @ApiPropertyOptional({ description: 'Use STARTTLS' })
  @IsOptional()
  @IsBoolean()
  use_tls?: boolean;

  @ApiPropertyOptional({ description: 'Use implicit SSL' })
  @IsOptional()
  @IsBoolean()
  use_ssl?: boolean;
}
