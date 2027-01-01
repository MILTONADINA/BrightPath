import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

/**
 * Feature 48 FR-005 / FR-006 DTOs. Amounts are exact integer minor units sent
 * as strings (no floating point). There is no tax, receipt or invoice field:
 * a donation is never treated as a fee obligation.
 */
const INTENT_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;

export class RestrictedFundAllocationCreateDto {
  @ApiProperty({
    description:
      'Logical mutation id (replay returns the committed allocation)',
  })
  @IsString()
  @Matches(INTENT_PATTERN)
  intent_id!: string;

  @ApiProperty({ description: 'Leaf school (ADR-006)', format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Authentic settlement (manual payment) being allocated',
    format: 'uuid',
  })
  @IsUUID()
  settlement_id!: string;

  @ApiProperty({
    description: 'Finance contribution family that references the settlement',
    format: 'uuid',
  })
  @IsUUID()
  contribution_family_id!: string;

  @ApiProperty({ description: 'Approved restricted fund', format: 'uuid' })
  @IsUUID()
  fund_id!: string;

  @ApiProperty({
    description: 'Fund version the approver saw (stale authority is denied)',
    example: '1',
  })
  @IsString()
  @Matches(/^[1-9][0-9]{0,8}$/)
  fund_version!: string;

  @ApiProperty({
    description: 'Restricted purpose reference the approver saw',
    maxLength: 200,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  purpose_ref!: string;

  @ApiProperty({
    description: 'ISO 4217 currency; must equal fund and settlement',
    example: 'KES',
  })
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @ApiProperty({
    description: 'Exact positive amount in minor units',
    example: '1000000',
  })
  @IsString()
  @Matches(/^[1-9][0-9]{0,15}$/)
  amount_minor!: string;
}

export class RestrictedFundAllocationCorrectionDto {
  @ApiProperty({ description: 'Logical mutation id' })
  @IsString()
  @Matches(INTENT_PATTERN)
  intent_id!: string;

  @ApiProperty({ description: 'Leaf school (ADR-006)', format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Signed non-zero correction in minor units',
    example: '-50000',
  })
  @IsString()
  @Matches(/^-?[1-9][0-9]{0,15}$/)
  delta_minor!: string;

  @ApiProperty({
    description: 'Why the allocation is corrected',
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class RestrictedFundAllocationIdParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id!: string;
}
