import { ApiProperty } from '@nestjs/swagger';

/**
 * FR-006 (BP-BLUEPRINT-0752-001): the asset-scoped maintenance chain read.
 * Money is an exact decimal string with its ISO-4217 code on the same object;
 * a missing figure is null (shown as unknown), never 0 (FR-015).
 */
export class AssetMaintenanceCostDto {
  @ApiProperty({ type: String, nullable: true, example: '125.5000' })
  amount!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'ZAR' })
  currency!: string | null;
}

export class AssetMaintenanceFindingPartDto {
  @ApiProperty() part!: string;
  @ApiProperty({ type: String, nullable: true }) part_ref!: string | null;
  @ApiProperty({ example: '2' }) quantity!: string;
  @ApiProperty({ example: 'each' }) unit!: string;
}

export class AssetMaintenanceMeterReadingDto {
  @ApiProperty() meter!: string;
  @ApiProperty({ example: '1520.5' }) value!: string;
  @ApiProperty({ example: 'h' }) unit!: string;
}

export class AssetMaintenanceFindingsDetailDto {
  @ApiProperty({ type: [AssetMaintenanceFindingPartDto] })
  parts!: AssetMaintenanceFindingPartDto[];

  @ApiProperty({ type: [AssetMaintenanceMeterReadingDto] })
  meter_readings!: AssetMaintenanceMeterReadingDto[];
}

export class AssetMaintenanceCompletionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() work_order_version!: number;
  @ApiProperty({ format: 'uuid' }) performer_ref!: string;
  @ApiProperty({ format: 'date-time' }) performed_at!: string;
  @ApiProperty({ type: String, nullable: true, example: '2026-11-10' })
  performed_local_date!: string | null;
  @ApiProperty({ type: String, nullable: true, example: '11:30:00' })
  performed_local_time!: string | null;
  @ApiProperty({ type: String, nullable: true, example: 'Africa/Nairobi' })
  performed_timezone!: string | null;
  @ApiProperty({ type: String, nullable: true }) findings!: string | null;
  @ApiProperty({ type: AssetMaintenanceFindingsDetailDto, nullable: true })
  findings_detail!: AssetMaintenanceFindingsDetailDto | null;
  @ApiProperty({ type: AssetMaintenanceCostDto })
  cost!: AssetMaintenanceCostDto;
  @ApiProperty() finance_ref!: string;
  @ApiProperty() inspection_ref!: string;
  @ApiProperty() next_due_rule!: string;
  @ApiProperty({ format: 'uuid' }) accepted_by!: string;
  @ApiProperty({ format: 'date-time' }) accepted_at!: string;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  supersedes_completion_id!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  superseded_by_completion_id!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class AssetMaintenanceWorkOrderDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() status!: string;
  @ApiProperty() priority!: string;
  @ApiProperty() work_order_version!: number;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  completed_at!: string | null;
  @ApiProperty({
    type: [AssetMaintenanceCompletionDto],
    description:
      'Completion chain, oldest first; corrections supersede, never overwrite',
  })
  completions!: AssetMaintenanceCompletionDto[];
}

export class AssetMaintenancePageDto {
  @ApiProperty({ format: 'uuid' }) asset_id!: string;
  @ApiProperty({ type: [AssetMaintenanceWorkOrderDto] })
  items!: AssetMaintenanceWorkOrderDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({
    description:
      'False when a completion chain on this page was cut at its bound',
  })
  chains_complete!: boolean;
}
