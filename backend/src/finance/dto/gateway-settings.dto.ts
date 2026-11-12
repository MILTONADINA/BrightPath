import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * M-Pesa (Daraja) gateway credentials. Secrets are encrypted at rest and are
 * write-only: the GET endpoint never returns them, and an omitted/blank secret
 * field PRESERVES the stored value on save — so they are optional on update.
 */
export class MpesaSettingsDto {
  @ApiPropertyOptional({ maxLength: 512 })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  consumer_key?: string;

  @ApiPropertyOptional({ maxLength: 512 })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  consumer_secret?: string;

  @ApiPropertyOptional({ maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  business_shortcode?: string;

  @ApiPropertyOptional({ maxLength: 512 })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  passkey?: string;

  @ApiProperty()
  @IsBoolean()
  is_sandbox!: boolean;

  @ApiProperty()
  @IsBoolean()
  is_enabled!: boolean;
}

/** Stripe gateway credentials. Secrets are encrypted at rest and write-only. */
export class StripeSettingsDto {
  @ApiPropertyOptional({ maxLength: 512 })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  publishable_key?: string;

  @ApiPropertyOptional({ maxLength: 512 })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  secret_key?: string;

  @ApiPropertyOptional({ maxLength: 512 })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  webhook_secret?: string;

  // The portal's gateway card round-trips a test/live toggle; without this the
  // whitelist pipe 400'd every Stripe settings save.
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_test_mode?: boolean;

  @ApiProperty()
  @IsBoolean()
  is_enabled!: boolean;
}
