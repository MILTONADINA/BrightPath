import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsCanonicalCurrencyCode } from '../../common/canonical-currency.decorator';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL D3 - contribution offer request contract.
 *
 * Carries exactly one family discriminator and aggregate reference. It has NO
 * amount, currency-of-money, tax_deductible or tax_receipt_issued property:
 * the global whitelist pipe (app-setup.ts) refuses any such key with 400.
 * Monetary contributions never enter through this DTO (FR-005); they come
 * from a finance settlement reference (not in this build). Spec:
 * features/feature-44-alumni-contribution-model.md FR-001..FR-009.
 */
export class CreateContributionOfferDto {
  @ApiProperty({
    description: 'Contribution family (finance is never offered)',
    enum: ['in_kind', 'engagement'],
  })
  @IsIn(['in_kind', 'engagement'])
  family!: 'in_kind' | 'engagement';

  @ApiProperty({
    description: 'Current principal-to-alumnus relationship version',
    format: 'uuid',
  })
  @IsUUID()
  relationship_version_id!: string;

  @ApiPropertyOptional({
    description: 'In-kind aggregate reference (family = in_kind)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  in_kind_aggregate_id?: string;

  @ApiPropertyOptional({
    description: 'Engagement aggregate reference (family = engagement)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  engagement_aggregate_id?: string;

  @ApiPropertyOptional({
    description:
      'Finance settlement reference (refused: finance is not offered)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  finance_settlement_id?: string;

  @ApiProperty({
    description: 'Client intent identifier for idempotent replay',
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ description: 'Description of the offer', maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description!: string;
}

/**
 * FR-005 / US-44.3 - finance-link request. A monetary contribution is only
 * ever derived from an exact finance settlement. There is deliberately NO
 * amount property: the amount is read from the settlement, never typed.
 */
export class LinkFinanceContributionDto {
  @ApiProperty({
    description: 'Alumnus the contribution belongs to',
    format: 'uuid',
  })
  @IsUUID()
  alumni_id!: string;

  @ApiProperty({
    description: 'Current principal-to-alumnus relationship version',
    format: 'uuid',
  })
  @IsUUID()
  relationship_version_id!: string;

  @ApiProperty({
    description: 'Exact finance settlement reference (the only money source)',
    format: 'uuid',
  })
  @IsUUID()
  finance_settlement_id!: string;

  @ApiPropertyOptional({
    description:
      'Restricted-purpose allocation the claim cites; must reconcile to the same currency',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  restricted_allocation_id?: string;

  @ApiPropertyOptional({
    description:
      'Recurring mandate the claim cites; must reconcile to the same currency',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  mandate_id?: string;

  @ApiPropertyOptional({
    description:
      'Correction or refund the claim cites; must reconcile to the same currency',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  correction_id?: string;

  @ApiProperty({
    description:
      'Currency the claim reports; must equal the settlement currency',
    example: 'KES',
  })
  @IsCanonicalCurrencyCode()
  currency!: string;

  @ApiProperty({
    description: 'Client intent identifier for idempotent replay',
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;
}

/**
 * US-44.4 / FR-008 - in-kind acceptance request. Like the offer DTO it has no
 * amount, tax or receipt property; the whitelist pipe refuses those keys.
 * `expected_version` is the compare-and-swap guard on the acceptance version
 * (the number of the last acceptance, 0 before the first one).
 */
export class AcceptContributionDto {
  /** Current principal-to-alumnus relationship version (FR-003, bound per transition). */
  @ApiProperty({
    description: 'Current principal-to-alumnus relationship version',
    format: 'uuid',
  })
  @IsUUID()
  relationship_version_id!: string;

  @ApiProperty({
    description: 'Client intent identifier for idempotent replay',
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiPropertyOptional({
    description: 'Acceptance version the caller last saw (0 before the first)',
    minimum: 0,
    maximum: 1000000,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000000)
  expected_version?: number;
}
