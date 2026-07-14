import {
  IsString,
  IsBoolean,
  IsOptional,
  IsObject,
  IsUUID,
  IsIn,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * SSO integration settings (OAuth 2.0 / SAML 2.0). Persisted on the generic
 * `integration_settings` row (integration_type='sso'); the config is stored as
 * an encrypted JSON blob and `client_secret` is write-only (never echoed on
 * read, preserved when re-saved blank).
 *
 * `tenant_id` is accepted (the portal sends it) but IGNORED — the server always
 * derives the tenant from the authenticated user.
 */
export class UpsertSsoSettingsDto {
  @ApiPropertyOptional({ description: 'Ignored — tenant derived server-side' })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiProperty({ description: 'SSO protocol', enum: ['oauth', 'saml'] })
  @IsIn(['oauth', 'saml'])
  provider_type!: 'oauth' | 'saml';

  @ApiPropertyOptional({ description: 'OAuth provider name', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  provider?: string;

  @ApiPropertyOptional({ description: 'OAuth client id', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  client_id?: string;

  @ApiPropertyOptional({
    description: 'OAuth client secret (write-only)',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  client_secret?: string;

  @ApiPropertyOptional({ description: 'OAuth redirect URI', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  redirect_uri?: string;

  @ApiPropertyOptional({ description: 'SAML entity id', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  entity_id?: string;

  @ApiPropertyOptional({ description: 'SAML SSO URL', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  sso_url?: string;

  @ApiPropertyOptional({
    description: 'SAML X.509 certificate',
    maxLength: 10000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  certificate?: string;

  @ApiPropertyOptional({ description: 'SAML attribute mapping' })
  @IsOptional()
  @IsObject()
  attribute_mapping?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Whether SSO is enabled' })
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}
