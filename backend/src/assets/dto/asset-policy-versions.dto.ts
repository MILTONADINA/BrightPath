import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsDateString,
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
import { queryInt } from '../../common/dto/query-int.transform';

/**
 * FR-002 (BP-BLUEPRINT-0750-001): publish an immutable policy version for one
 * category at one school leaf. Every field is required; there is no default.
 * Unknown fields (including depreciation_rate) are refused by the global
 * ValidationPipe.
 */
export class AssetPolicyVersionDto {
  @ApiProperty({ format: 'uuid', description: 'Stable operation id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf the policy is for' })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({ example: 'each', maxLength: 20 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  measureUnit!: string;

  @ApiProperty({ example: 'ZAR', description: 'ISO-4217 valuation currency' })
  @IsCanonicalCurrencyCode()
  valuationCurrency!: string;

  @ApiProperty({ example: 'annual-inspection', maxLength: 40 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  maintenanceRule!: string;

  @ApiProperty({ example: 'business-record', maxLength: 40 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  dataClass!: string;

  @ApiProperty({
    description: 'Reference to the school-supplied accounting-policy version',
    maxLength: 120,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  accountingPolicyRef!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'FR-002: the accounting-policy version (same school, same accountingPolicyRef) this class policy uses',
  })
  @IsOptional()
  @IsUUID()
  accountingPolicyVersionId?: string;

  @ApiProperty({ example: '2026-01-01' })
  @IsDateString({ strict: true })
  effectiveFrom!: string;

  @ApiPropertyOptional({ example: '2027-01-01', description: 'Exclusive end' })
  @IsOptional()
  @IsDateString({ strict: true })
  effectiveTo?: string;
}

/**
 * FR-013 (BP-BLUEPRINT-0756-001): declare the approval workflow of one asset
 * class at one school leaf. A recipe identical to another class's declared
 * recipe is refused as generic reuse.
 */
export class AssetApprovalDeclarationDto {
  @ApiProperty({ format: 'uuid', description: 'Stable operation id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({ type: [String], example: ['admin'] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  approverActors!: string[];

  @ApiProperty({ type: [String], example: ['requested', 'approved'] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  statuses!: string[];

  @ApiProperty({ description: 'Whether requester and approver must differ' })
  @IsBoolean()
  separationOfDuties!: boolean;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  offlineSemantics!: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  safetySemantics!: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  accountingSemantics!: string;
}

export class AssetPolicyListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organizationId?: string;

  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Transform(({ value }) => queryInt(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    maximum: 2147483647,
    description: 'Return versions after this number',
  })
  @IsOptional()
  @Transform(({ value }) => queryInt(value))
  @IsInt()
  @Min(0)
  @Max(2147483647)
  afterVersion?: number;
}
