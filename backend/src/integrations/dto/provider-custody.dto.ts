import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

const PROVIDER_KEY = /^[a-z][a-z0-9_]{1,39}$/;

/** Path parameter naming a provider key (never a URL or free text). */
export class ProviderCustodyProviderParamDto {
  @ApiProperty({ example: 'google_classroom', pattern: PROVIDER_KEY.source })
  @IsString()
  @Matches(PROVIDER_KEY)
  provider!: string;
}

/** FR-001: the provider account the administrator intends to connect. */
export class ProviderCustodyOAuthStartDto {
  @ApiProperty({
    description:
      'Provider account reference named in the current provider decision; a callback for any other account is refused.',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  account_ref!: string;
}

/** FR-002: provider redirect query. Values are never logged or echoed. */
export class ProviderCustodyOAuthCallbackQueryDto {
  @ApiProperty({ description: 'Opaque OAuth state', maxLength: 512 })
  @IsString()
  @Length(16, 512)
  state!: string;

  @ApiProperty({ description: 'Authorization code', maxLength: 2048 })
  @IsString()
  @Length(1, 2048)
  code!: string;
}

export class ProviderCustodyOAuthStartResponseDto {
  @ApiProperty({ description: 'Provider authorization redirect only' })
  redirect_url!: string;

  @ApiProperty({ format: 'date-time' })
  expires_at!: string;
}

export class ProviderCustodyDisconnectResponseDto {
  @ApiProperty()
  disconnected!: boolean;

  @ApiProperty()
  decisions_invalidated!: number;
}

/** Keyset page query (default 25, at most 100). */
export class ProviderCustodyDecisionListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class ProviderCustodyDecisionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: ['tenant', 'catalogue'] }) scope!: string;
  @ApiProperty() catalogue_operation_id!: string;
  @ApiProperty() provider!: string;
  @ApiProperty() product_version!: string;
  @ApiProperty() country!: string;
  @ApiProperty({ nullable: true, type: String }) currency!: string | null;
  @ApiProperty({ enum: ['sandbox', 'live'] }) environment!: string;
  @ApiProperty() status!: string;
  @ApiProperty() evidence_digest!: string;
  @ApiProperty({ format: 'date-time' }) valid_from!: string;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  valid_to!: string | null;
}

export class ProviderCustodyDecisionPageDto {
  @ApiProperty({ type: [ProviderCustodyDecisionViewDto] })
  data!: ProviderCustodyDecisionViewDto[];

  @ApiProperty({ nullable: true, type: String })
  next_cursor!: string | null;
}
