import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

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
