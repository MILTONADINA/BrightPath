import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

const MINOR_UNITS = /^[1-9]\d{0,17}$/;
const ISO_CURRENCY = /^[A-Z]{3}$/;
const ISO_COUNTRY = /^[A-Z]{2}$/;
const PROVIDER_ID = /^[a-z][a-z0-9_-]{1,59}$/;
/** Opaque provider reference. A credential-shaped value is not a reference (FR-011). */
const OPAQUE_REF = /^(?!.*credential)[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/i;

/** Fields every feature-75 provider operation names exactly (FR-009). */
export class ProviderOperationBaseDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Durable client intent id (idempotency identity)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'ADR-006 leaf school' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    example: 'fixture',
    description: 'Provider id of the admitted decision',
  })
  @IsString()
  @Matches(PROVIDER_ID)
  provider!: string;

  @ApiProperty({
    description: 'Provider account reference of the admitted decision',
  })
  @IsString()
  @Matches(OPAQUE_REF)
  account_ref!: string;

  @ApiProperty({ enum: ['SANDBOX', 'LIVE'] })
  @IsIn(['SANDBOX', 'LIVE'])
  environment!: 'SANDBOX' | 'LIVE';

  @ApiProperty({ example: 'KE', description: 'ISO 3166-1 alpha-2' })
  @IsString()
  @Matches(ISO_COUNTRY)
  country!: string;
}

/** Money-bearing operations: exact minor units as a string plus ISO currency. */
export class ProviderMoneyOperationDto extends ProviderOperationBaseDto {
  @ApiProperty({
    example: '150000',
    description: 'Positive integer minor units, as a string',
  })
  @IsString()
  @Matches(MINOR_UNITS)
  amount_minor!: string;

  @ApiProperty({ example: 'KES', description: 'ISO 4217 currency' })
  @IsString()
  @Matches(ISO_CURRENCY)
  currency!: string;
}

export class ProviderMandateCreateDto extends ProviderMoneyOperationDto {
  @ApiProperty({ format: 'uuid', description: 'Payer the mandate debits' })
  @IsUUID()
  payer_id!: string;

  @ApiPropertyOptional({
    description: 'Obligation (invoice or plan) reference',
  })
  @IsOptional()
  @IsString()
  @Matches(OPAQUE_REF)
  obligation_ref?: string;
}

export class ProviderPayoutCreateDto extends ProviderMoneyOperationDto {
  @ApiProperty({
    description: 'Opaque recipient reference (never raw account details)',
  })
  @IsString()
  @Matches(OPAQUE_REF)
  recipient_ref!: string;
}

export class ProviderPromptCreateDto extends ProviderMoneyOperationDto {
  @ApiProperty({ format: 'uuid', description: 'Payer who receives the prompt' })
  @IsUUID()
  payer_id!: string;

  @ApiProperty({
    description: 'Obligation (invoice) reference the prompt collects',
  })
  @IsString()
  @Matches(OPAQUE_REF)
  obligation_ref!: string;
}

export class ProviderTokenizationSessionDto extends ProviderOperationBaseDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Payer the opaque token is bound to',
  })
  @IsUUID()
  payer_id!: string;
}

export class ProviderPayoutApproveDto {
  @ApiProperty({ format: 'uuid', description: 'Durable approval intent id' })
  @IsUUID()
  intent_id!: string;
}

export class ProviderOperationListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor (last id of the previous page)',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ProviderOperationViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ enum: ['MANDATE', 'PAYOUT', 'PROMPT', 'TOKENIZE'] })
  operation!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({
    enum: [
      'REQUESTED',
      'AWAITING_PROVIDER',
      'INDETERMINATE',
      'SUCCEEDED',
      'FAILED',
      'REVOKED',
    ],
  })
  state!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String }) effect_id!:
    string | null;
  @ApiProperty({ nullable: true, type: String }) provider_reference!:
    string | null;
  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Integer minor units as a string',
  })
  amount_minor!: string | null;
  @ApiProperty({ nullable: true, type: String }) currency!: string | null;
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'TOKENIZE: provider-hosted entry reference',
  })
  hosted_entry_ref?: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
}

export class ProviderOperationPageDto {
  @ApiProperty({ type: [ProviderOperationViewDto] })
  items!: ProviderOperationViewDto[];
  @ApiProperty({ format: 'uuid', nullable: true, type: String }) next_cursor!:
    string | null;
}
