import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

/** M-Pesa (Daraja) gateway credentials. Secrets are encrypted at rest. */
export class MpesaSettingsDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  consumer_key!: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  consumer_secret!: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  business_shortcode!: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  passkey!: string;

  @ApiProperty()
  @IsBoolean()
  is_sandbox!: boolean;

  @ApiProperty()
  @IsBoolean()
  is_enabled!: boolean;
}

/** Stripe gateway credentials. Secrets are encrypted at rest. */
export class StripeSettingsDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  publishable_key!: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  secret_key!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  webhook_secret?: string;

  @ApiProperty()
  @IsBoolean()
  is_enabled!: boolean;
}
