import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsCanonicalCurrencyCode } from '../../common/canonical-currency.decorator';

/** An opaque code: the method/rounding vocabulary is undecided (LB-07-FINANCE). */
const POLICY_CODE = /^[A-Z][A-Z0-9_]{1,39}$/;
/** An exact decimal rate as a string (never a float). */
const EXACT_RATE = /^\d{1,6}(\.\d{1,6})?$/;

/**
 * FR-002 (BP-BLUEPRINT-0750-001): publish an immutable accounting-policy
 * version for one school leaf. Every field is required except the window end;
 * there is no default method, rate, life, rounding or currency.
 */
export class AssetAccountingPolicyVersionDto {
  @ApiProperty({ format: 'uuid', description: 'Stable operation id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf the policy is for' })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({
    example: 'FIXED-ASSETS-2026',
    maxLength: 120,
    description:
      'The policy name class policies reference (accountingPolicyRef)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  policyRef!: string;

  @ApiProperty({
    example: 'STRAIGHT_LINE',
    description: 'Opaque method code; no vocabulary is approved yet',
  })
  @IsString()
  @Matches(POLICY_CODE, { message: 'method must be an upper-case code' })
  method!: string;

  @ApiProperty({ example: '0.200000', description: 'Exact decimal string' })
  @IsString()
  @Matches(EXACT_RATE, { message: 'rate must be an exact decimal string' })
  rate!: string;

  @ApiProperty({ example: 60, minimum: 1, maximum: 1200 })
  @IsInt()
  @Min(1)
  @Max(1200)
  usefulLifeMonths!: number;

  @ApiProperty({ example: 'HALF_UP_2', description: 'Opaque rounding code' })
  @IsString()
  @Matches(POLICY_CODE, { message: 'rounding must be an upper-case code' })
  rounding!: string;

  @ApiProperty({ example: 'ZAR', description: 'ISO-4217 currency' })
  @IsCanonicalCurrencyCode()
  currency!: string;

  @ApiProperty({ example: '2026-01-01' })
  @IsDateString({ strict: true })
  effectiveFrom!: string;

  @ApiPropertyOptional({
    example: '2027-01-01',
    nullable: true,
    description: 'Exclusive end',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  effectiveTo?: string;
}

export class AssetAccountingPolicyVersionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() policy_ref!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty() method!: string;
  @ApiProperty({ example: '0.200000' }) rate!: string;
  @ApiProperty() useful_life_months!: number;
  @ApiProperty() rounding!: string;
  @ApiProperty({ example: 'ZAR' }) currency!: string;
  @ApiProperty({ example: '2026-01-01' }) effective_from!: string;
  @ApiProperty({ type: String, nullable: true, example: '2027-01-01' })
  effective_to!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class AssetAccountingPolicyPublishResultDto {
  @ApiProperty({ type: AssetAccountingPolicyVersionViewDto })
  version!: AssetAccountingPolicyVersionViewDto;

  @ApiProperty({ description: 'True when the same intent was replayed' })
  replayed!: boolean;
}
