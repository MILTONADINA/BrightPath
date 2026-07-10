import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

/**
 * M-Pesa (Daraja) gateway credentials. Secrets are encrypted at rest and are
 * write-only: the GET endpoint never returns them, and an omitted/blank secret
 * field PRESERVES the stored value on save — so they are optional on update.
 */
export class MpesaSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  consumer_key?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  consumer_secret?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  business_shortcode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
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
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  publishable_key?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  secret_key?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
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
