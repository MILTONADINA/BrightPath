import { ApiProperty } from '@nestjs/swagger';
import { AssetJourneyCustodyMetaDto } from './asj-reports-custody.dto';

/**
 * Feature 58 FR-010 report and FR-013 scan-intent responses
 * (INV-CONTRACT-023), mirroring AssetJourneyReportsService and
 * AssetJourneyScanIntentsService. Money is an exact decimal string per
 * currency; nothing is summed across currencies.
 */

/** `cohort` of the register report. */
export class AssetJourneyRegisterCohortDto {
  @ApiProperty({ type: String, format: 'uuid' }) organizationId!: string;
  @ApiProperty({ type: String, format: 'date-time' }) asOf!: string;
  @ApiProperty({ type: 'integer' }) total!: number;
}

/** `completeness` of the register report (counted over this page). */
export class AssetJourneyRegisterCompletenessDto {
  @ApiProperty({ type: 'integer' }) rowsWithMissingFields!: number;
  @ApiProperty({ type: String, example: 'assets.custody_version' })
  sourceVersion!: string;
}

/** Recorded purchase cost of one asset (`registerRow`). */
export class AssetJourneyPurchaseCostDto {
  @ApiProperty({ type: String, description: 'Exact decimal, 4 places' })
  amount!: string;
  @ApiProperty({ type: String, example: 'KES' }) currency!: string;
}

/** One register row (`registerRow`, asj-reports.helper.ts). */
export class AssetJourneyRegisterRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) assetCode!: string;
  @ApiProperty({ type: String }) assetName!: string;
  @ApiProperty({ type: String, format: 'uuid' }) categoryId!: string;
  @ApiProperty({
    type: String,
    enum: ['ACTIVE', 'DISPOSED', 'MISSING', 'OUT_OF_SERVICE'],
  })
  state!: string;
  @ApiProperty({ type: String, nullable: true }) condition!: string | null;
  @ApiProperty({ type: 'integer' }) custodyVersion!: number;
  @ApiProperty({
    type: AssetJourneyPurchaseCostDto,
    nullable: true,
    description: 'Null when the price or the currency is missing',
  })
  purchaseCost!: AssetJourneyPurchaseCostDto | null;
  @ApiProperty({ type: [String], description: 'Missing source fields' })
  missing!: string[];
}

/** GET /assets/reports/register. */
export class AssetJourneyRegisterReportDto {
  @ApiProperty({ type: AssetJourneyRegisterCohortDto })
  cohort!: AssetJourneyRegisterCohortDto;
  @ApiProperty({ type: AssetJourneyRegisterCompletenessDto })
  completeness!: AssetJourneyRegisterCompletenessDto;
  @ApiProperty({ type: [AssetJourneyRegisterRowDto] })
  data!: AssetJourneyRegisterRowDto[];
  @ApiProperty({ type: AssetJourneyCustodyMetaDto })
  meta!: AssetJourneyCustodyMetaDto;
}

/** `cohort` of the valuation report. */
export class AssetJourneyValuationCohortDto {
  @ApiProperty({ type: String, format: 'uuid' }) organizationId!: string;
  @ApiProperty({ type: String, format: 'date-time' }) asOf!: string;
}

/** One currency partition (`partitionByCurrency`). */
export class AssetJourneyCurrencyPartitionDto {
  @ApiProperty({ type: String, example: 'KES' }) currency!: string;
  @ApiProperty({ type: 'integer' }) assetCount!: number;
  @ApiProperty({ type: String, description: 'Exact decimal, 4 places' })
  recordedCost!: string;
}

/** `completeness` of the valuation report. */
export class AssetJourneyValuationCompletenessDto {
  @ApiProperty({ type: 'integer' }) currencyMissingCount!: number;
}

/** GET /assets/reports/valuation. */
export class AssetJourneyValuationReportDto {
  @ApiProperty({ type: AssetJourneyValuationCohortDto })
  cohort!: AssetJourneyValuationCohortDto;
  @ApiProperty({ type: String, enum: ['POLICY_MISSING'] })
  valuationStatus!: string;
  @ApiProperty({ type: String, enum: ['RECORDED_PURCHASE_COST'] })
  basis!: string;
  @ApiProperty({ type: [AssetJourneyCurrencyPartitionDto] })
  partitions!: AssetJourneyCurrencyPartitionDto[];
  @ApiProperty({ type: AssetJourneyValuationCompletenessDto })
  completeness!: AssetJourneyValuationCompletenessDto;
}

/** `maintenance_out_of_service` row (maintenance report). */
export class AssetJourneyOutOfServiceRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) asset_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) fault_id!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  released_by_acceptance_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  released_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** GET /assets/reports/maintenance: a keyset page of ACTIVE controls. */
export class AssetJourneyMaintenanceReportDto {
  @ApiProperty({ type: [AssetJourneyOutOfServiceRowDto] })
  data!: AssetJourneyOutOfServiceRowDto[];
  @ApiProperty({ type: AssetJourneyCustodyMetaDto })
  meta!: AssetJourneyCustodyMetaDto;
}

/** One applied LOST transition (the missing report's Prisma select). */
export class AssetJourneyMissingRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) asset_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  from_holder_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: 'integer' }) base_custody_version!: number;
}

/** GET /assets/reports/missing: a keyset page of applied LOST transitions. */
export class AssetJourneyMissingReportDto {
  @ApiProperty({ type: [AssetJourneyMissingRowDto] })
  data!: AssetJourneyMissingRowDto[];
  @ApiProperty({ type: AssetJourneyCustodyMetaDto })
  meta!: AssetJourneyCustodyMetaDto;
}

/** One per-item scan decision (`ItemDecision` plus the device sequence). */
export class AssetJourneyScanResultDto {
  @ApiProperty({
    type: String,
    enum: [
      'APPLIED',
      'DUPLICATE',
      'CONFLICT',
      'STALE_CUSTODY',
      'UNSUPPORTED_VERSION',
    ],
  })
  result!: string;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({
    type: 'integer',
    required: false,
    description: 'Current custody version, on APPLIED and STALE_CUSTODY only',
  })
  currentVersion?: number;
  @ApiProperty({ type: 'integer' }) deviceSequence!: number;
}

/** POST /assets/scan-intents: one result per submitted item, in order. */
export class AssetJourneyScanBatchResultDto {
  @ApiProperty({ type: [AssetJourneyScanResultDto] })
  results!: AssetJourneyScanResultDto[];
}
