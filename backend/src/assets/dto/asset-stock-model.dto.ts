import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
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
import { ASSET_CLASS_CODES } from '../asset-class-enablement.helper';

/**
 * Feature 59 US-59.1/US-59.2/US-59.4 read and outcome contracts. The global
 * ValidationPipe runs with whitelist + forbidNonWhitelisted, so a body or query
 * carrying `current_value`, `current_stock`, `photo_url`, `tenant_id` or any
 * other undeclared field is rejected (400). Decimals travel as strings.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Opaque keyset cursor (base64url of the last row's sort key). */
const CURSOR = /^[A-Za-z0-9_-]{1,200}$/;

export const ASSET_STOCK_MODEL_OUTCOMES = [
  'REJECTED',
  'CANCELLED',
  'INDETERMINATE',
] as const;
export type AssetStockModelOutcome =
  (typeof ASSET_STOCK_MODEL_OUTCOMES)[number];

export class AssetStockModelPageQueryDto {
  @ApiPropertyOptional({ description: 'Opaque keyset cursor from next_cursor' })
  @IsOptional()
  @IsString()
  @Matches(CURSOR)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class AssetStockModelValuationQueryDto {
  @ApiProperty({
    example: '2026-11-12',
    description: 'Valuation date (school-local calendar date, YYYY-MM-DD)',
  })
  @IsString()
  @Matches(ISO_DATE, { message: 'asOf must be YYYY-MM-DD' })
  asOf!: string;
}

export class AssetStockModelRegisterQueryDto extends AssetStockModelPageQueryDto {
  @ApiPropertyOptional({ enum: ASSET_CLASS_CODES })
  @IsOptional()
  @IsIn(ASSET_CLASS_CODES)
  classCode?: (typeof ASSET_CLASS_CODES)[number];

  @ApiPropertyOptional({ format: 'uuid', description: 'School leaf filter' })
  @IsOptional()
  @IsUUID()
  organizationId?: string;
}

/** FR-007: an explicit rejected, cancelled or indeterminate handover outcome. */
export class AssetStockModelOutcomeDto {
  @ApiProperty({ format: 'uuid', description: 'Stable operation id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ASSET_STOCK_MODEL_OUTCOMES })
  @IsIn(ASSET_STOCK_MODEL_OUTCOMES)
  outcome!: AssetStockModelOutcome;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

// ---- responses ------------------------------------------------------------

export class AssetStockModelValuationSourceDto {
  @ApiProperty() kind!: string;
  @ApiProperty() ref!: string;
}

/** Declared derived value. Unreachable until an accounting-policy version exists. */
export class AssetStockModelValuationDto {
  @ApiProperty({ example: '1250.0000' }) amount!: string;
  @ApiProperty({ example: 'ZAR' }) currency!: string;
  @ApiProperty() policyVersion!: string;
  @ApiProperty({ type: [AssetStockModelValuationSourceDto] })
  sources!: AssetStockModelValuationSourceDto[];
}

export class AssetStockModelValuationMissingDto {
  @ApiProperty({ enum: ['POLICY_MISSING'] }) status!: 'POLICY_MISSING';
  @ApiProperty({
    enum: [
      'UNVERSIONED',
      'NO_VERSION_IN_FORCE',
      'ACCOUNTING_POLICY_UNAVAILABLE',
      'ACCOUNTING_VERSION_NOT_IN_FORCE',
      'ACCOUNTING_METHOD_UNDECIDED',
    ],
  })
  reason!: string;
  @ApiProperty({ format: 'uuid' }) asset_id!: string;
  @ApiProperty({ example: '2026-11-12' }) as_of!: string;
}

export class AssetStockModelMoneyDto {
  @ApiProperty({ nullable: true, type: String, example: '1500.00' })
  amount!: string | null;
  @ApiProperty({ nullable: true, type: String, example: 'ZAR' })
  currency!: string | null;
}

export class AssetStockModelRegisterRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() asset_code!: string;
  @ApiProperty() asset_name!: string;
  @ApiProperty({ format: 'uuid', description: 'Custody holder school leaf' })
  organization_id!: string;
  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  legal_owner_organization_id!: string | null;
  @ApiProperty({ nullable: true, type: String }) class_code!: string | null;
  @ApiProperty({ example: 'IN_USE' }) state!: string;
  @ApiProperty({ type: AssetStockModelMoneyDto })
  purchase!: AssetStockModelMoneyDto;
  @ApiProperty({ enum: ['POLICY_MISSING', 'CLASS_NOT_ENABLED'] })
  valuation_status!: string;
  @ApiProperty() custody_version!: number;
}

export class AssetStockModelCompletenessDto {
  @ApiProperty() returned!: number;
  @ApiProperty() total!: number;
}

export class AssetStockModelRegisterPageDto {
  @ApiProperty({ type: [AssetStockModelRegisterRowDto] })
  items!: AssetStockModelRegisterRowDto[];
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
  @ApiProperty({ type: AssetStockModelCompletenessDto })
  completeness!: AssetStockModelCompletenessDto;
}

export class AssetStockModelCustodyEventDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ enum: ['RELEASED', 'RECEIVED'] }) event_type!: string;
  @ApiProperty({ format: 'uuid' }) handover_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty() created_at!: string;
}

export class AssetStockModelCustodyHistoryDto {
  @ApiProperty({ format: 'uuid' }) asset_id!: string;
  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  legal_owner_organization_id!: string | null;
  @ApiProperty({ type: [AssetStockModelCustodyEventDto] })
  items!: AssetStockModelCustodyEventDto[];
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

export class AssetStockModelOutcomeRecordDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) handover_id!: string;
  @ApiProperty({ enum: ASSET_STOCK_MODEL_OUTCOMES }) outcome!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty() created_at!: string;
  @ApiProperty() replayed!: boolean;
}

export class AssetStockModelHandoverDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) asset_id!: string;
  @ApiProperty() base_custody_version!: number;
  @ApiProperty({ format: 'uuid' }) source_organization_id!: string;
  @ApiProperty({ format: 'uuid' }) destination_organization_id!: string;
  @ApiProperty({
    enum: ['RECEIVED', ...ASSET_STOCK_MODEL_OUTCOMES],
    description: 'RECEIVED unless an explicit final outcome is recorded',
  })
  status!: string;
  @ApiProperty({ type: [AssetStockModelCustodyEventDto] })
  legs!: AssetStockModelCustodyEventDto[];
  @ApiProperty({ nullable: true, type: AssetStockModelOutcomeRecordDto })
  outcome!: AssetStockModelOutcomeRecordDto | null;
  @ApiProperty() created_at!: string;
}

export class AssetStockModelMovementDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() movement_type!: string;
  @ApiProperty() bucket!: string;
  @ApiProperty({ example: '-3', description: 'Signed exact decimal' })
  quantity!: string;
  @ApiProperty() unit!: string;
  @ApiProperty({ nullable: true, type: String }) lot!: string | null;
  @ApiProperty({ nullable: true, type: String }) serial!: string | null;
  @ApiProperty({ nullable: true, type: String }) expiry!: string | null;
  @ApiProperty({ nullable: true, type: String }) source_ref!: string | null;
  @ApiProperty({ nullable: true, type: String })
  destination_ref!: string | null;
  @ApiProperty({ nullable: true, type: String }) approved_by!: string | null;
  @ApiProperty() reason!: string;
  @ApiProperty() occurred_at!: string;
}

export class AssetStockModelReservationDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() quantity!: string;
  @ApiProperty() unit!: string;
  @ApiProperty({ enum: ['HELD', 'RELEASED', 'CONSUMED'] }) state!: string;
  @ApiProperty() state_version!: number;
  @ApiProperty() reason!: string;
  @ApiProperty() created_at!: string;
  @ApiProperty({ nullable: true, type: String }) resolved_at!: string | null;
}

export class AssetStockModelCountDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() counted_quantity!: string;
  @ApiProperty() expected_on_hand!: string;
  @ApiProperty() unit!: string;
  @ApiProperty({ format: 'uuid' }) counted_by!: string;
  @ApiProperty() counted_at!: string;
}

export class AssetStockModelVarianceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) count_id!: string;
  @ApiProperty({ example: '2' }) variance_quantity!: string;
  @ApiProperty() unit!: string;
  @ApiProperty() corrected!: boolean;
  @ApiProperty() created_at!: string;
}

class AssetStockModelItemPageBase {
  @ApiProperty({ format: 'uuid' }) item_id!: string;
  @ApiProperty() unit!: string;
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

export class AssetStockModelMovementPageDto extends AssetStockModelItemPageBase {
  @ApiProperty({ type: [AssetStockModelMovementDto] })
  items!: AssetStockModelMovementDto[];
}
export class AssetStockModelReservationPageDto extends AssetStockModelItemPageBase {
  @ApiProperty({ type: [AssetStockModelReservationDto] })
  items!: AssetStockModelReservationDto[];
}
export class AssetStockModelCountPageDto extends AssetStockModelItemPageBase {
  @ApiProperty({ type: [AssetStockModelCountDto] })
  items!: AssetStockModelCountDto[];
}
export class AssetStockModelVariancePageDto extends AssetStockModelItemPageBase {
  @ApiProperty({ type: [AssetStockModelVarianceDto] })
  items!: AssetStockModelVarianceDto[];
}
