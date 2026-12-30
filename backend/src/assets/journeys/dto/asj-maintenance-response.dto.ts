import { ApiProperty } from '@nestjs/swagger';

/**
 * Feature 58 maintenance-chain responses (INV-CONTRACT-023): the whole stored
 * Prisma row, identical on the first write and on a replay. Decimal columns
 * serialise as exact decimal strings and timestamptz columns as ISO-8601.
 */

/** One element of the `maintenance_work_orders.parts` jsonb array. */
export class AssetJourneyWorkOrderPartRowDto {
  @ApiProperty({ type: String }) name!: string;
  @ApiProperty({ type: String, description: 'Exact decimal string' })
  quantity!: string;
  @ApiProperty({ type: String }) unit!: string;
}

/** `maintenance_faults` row (AssetJourneyMaintenanceService.reportFault). */
export class AssetJourneyFaultRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) asset_id!: string;
  @ApiProperty({ type: String }) risk!: string;
  @ApiProperty({ type: String }) description!: string;
  @ApiProperty({ type: String, format: 'uuid' }) reported_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** POST /maintenance/faults (`faultReportBody`), first write and intent replay. */
export class AssetJourneyFaultReportDto {
  @ApiProperty({ type: AssetJourneyFaultRowDto })
  fault!: AssetJourneyFaultRowDto;
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'The ACTIVE out-of-service control covering the asset',
  })
  outOfServiceId!: string;
}

/** `maintenance_work_orders` row (AssetJourneyMaintenanceService.issueWorkOrder). */
export class AssetJourneyWorkOrderRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) asset_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) fault_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) issued_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) performer_id!: string;
  @ApiProperty({
    type: [AssetJourneyWorkOrderPartRowDto],
    description: 'jsonb: the validated parts list as submitted',
  })
  parts!: AssetJourneyWorkOrderPartRowDto[];
  @ApiProperty({
    type: String,
    description: 'Exact decimal serialised as a JSON string',
  })
  cost_amount!: string;
  @ApiProperty({ type: String }) cost_currency!: string;
  @ApiProperty({ type: String }) evidence_ref!: string;
  @ApiProperty({ type: String, nullable: true }) resolution!: string | null;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `maintenance_acceptances` row (writeAcceptance). */
export class AssetJourneyAcceptanceRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) work_order_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) asset_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) inspector_id!: string;
  @ApiProperty({ type: String }) safety_inspection_ref!: string;
  @ApiProperty({ type: String }) condition!: string;
  @ApiProperty({ type: 'integer' }) condition_version!: number;
  @ApiProperty({ type: 'integer' }) custody_version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}
