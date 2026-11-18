import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Feature 93 SaaS lifecycle request contracts. Amounts are exact decimal
 * strings with an explicit ISO 4217 currency (INV-MONEY-002); every mutation
 * carries intent_id and, where it changes the subscription, base_version.
 */

const EXACT_DECIMAL = /^\d{1,14}(\.\d{1,6})?$/;

class SaasLifecycleIntentDto {
  @ApiProperty({
    description: 'Client intent id for idempotent replay',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

class SaasLifecycleVersionedDto extends SaasLifecycleIntentDto {
  @ApiProperty({
    description: 'Subscription version the caller last saw',
    minimum: 1,
    maximum: 2147483647,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;
}

export class SaasLifecycleRenewalDto extends SaasLifecycleVersionedDto {
  @ApiProperty({
    description: 'Term number being created (previous + 1)',
    minimum: 1,
    maximum: 100000,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  term_no!: number;

  @ApiProperty({ description: 'Explicit term start (ISO 8601 with offset)' })
  @IsDateString({ strict: true })
  starts_at!: string;

  @ApiProperty({ description: 'Explicit term end (ISO 8601 with offset)' })
  @IsDateString({ strict: true })
  ends_at!: string;

  @ApiProperty({
    description: 'Plan version reference fixed for this term',
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  plan_version_id!: string;

  @ApiProperty({
    description: 'Price version reference fixed for this term',
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  price_version_id!: string;

  @ApiProperty({
    description: 'ISO 4217 currency',
    example: 'KES',
    minLength: 3,
    maxLength: 3,
  })
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @ApiProperty({
    description: 'Exact decimal amount as a string',
    example: '1500.00',
  })
  @Matches(EXACT_DECIMAL)
  amount!: string;

  @ApiProperty({
    enum: ['manual', 'provider'],
    description: 'Collection method named by the approved terms',
  })
  @IsIn(['manual', 'provider'])
  method!: 'manual' | 'provider';
}

export class SaasLifecycleReconcileDto {
  @ApiProperty({
    description: 'Provider/manual effect id; a duplicate callback converges',
    format: 'uuid',
  })
  @IsUUID()
  effect_id!: string;

  @ApiProperty({ enum: ['settled', 'failed', 'indeterminate'] })
  @IsIn(['settled', 'failed', 'indeterminate'])
  outcome!: 'settled' | 'failed' | 'indeterminate';

  @ApiPropertyOptional({
    description: 'Settlement or failure evidence reference',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  evidence_ref?: string;

  @ApiPropertyOptional({ description: 'Exact settled amount as a string' })
  @IsOptional()
  @Matches(EXACT_DECIMAL)
  settled_amount?: string;

  @ApiPropertyOptional({
    description: 'ISO 4217 currency of the settled amount',
  })
  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @ApiPropertyOptional({ description: 'Provider reference', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  provider_ref?: string;
}

export class SaasLifecyclePastDueDto extends SaasLifecycleVersionedDto {
  @ApiProperty({
    description: 'Signed subscription policy version id',
    format: 'uuid',
  })
  @IsUUID()
  policy_id!: string;

  @ApiProperty({
    description: 'Evidence reference (non-collection or settlement)',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  evidence_ref!: string;
}

export class SaasLifecycleCancellationDto extends SaasLifecycleVersionedDto {
  @ApiProperty({
    description: 'Explicit effective instant (ISO 8601 with offset)',
  })
  @IsDateString({ strict: true })
  effective_at!: string;

  @ApiProperty({ description: 'Reason for cancelling', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class SaasLifecycleReactivationDto extends SaasLifecycleVersionedDto {
  @ApiProperty({
    description: 'Reference to the newly approved terms',
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  new_terms_ref!: string;

  @ApiProperty({ description: 'Explicit start of the new term' })
  @IsDateString({ strict: true })
  starts_at!: string;

  @ApiProperty({ description: 'Explicit end of the new term' })
  @IsDateString({ strict: true })
  ends_at!: string;

  @ApiProperty({
    description: 'Plan version reference of the new terms',
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  plan_version_id!: string;

  @ApiProperty({
    description: 'Price version reference of the new terms',
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  price_version_id!: string;

  @ApiProperty({ description: 'ISO 4217 currency', minLength: 3, maxLength: 3 })
  @Length(3, 3)
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @ApiProperty({ description: 'Exact decimal amount as a string' })
  @Matches(EXACT_DECIMAL)
  amount!: string;
}

export class SaasLifecyclePageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Keyset cursor (last term number seen)',
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  after?: number;
}
