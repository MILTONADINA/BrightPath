import { ApiProperty } from '@nestjs/swagger';

const EXACT_MONEY_PATTERN = '^\\d+\\.\\d{2}$';

export class LabMaintenanceEquipmentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  asset_code!: string;

  @ApiProperty({ type: String, nullable: true })
  category!: string | null;

  @ApiProperty({ type: String, nullable: true })
  location!: string | null;

  @ApiProperty({ type: String, nullable: true })
  status!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  purchase_date!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    pattern: EXACT_MONEY_PATTERN,
    description: 'Exact decimal purchase price; never a JSON number',
  })
  purchase_price!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  warranty_expiry!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  last_maintenance!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  next_maintenance_due!: string | null;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: string;
}

export class LabMaintenanceEquipmentSummaryResponseDto {
  @ApiProperty()
  name!: string;

  @ApiProperty()
  asset_code!: string;
}

export class LabMaintenanceResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  equipment_id!: string;

  @ApiProperty()
  type!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  scheduled_date!: string;

  @ApiProperty({ type: String, nullable: true })
  status!: string | null;

  @ApiProperty({ type: String, nullable: true })
  performed_by!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    pattern: EXACT_MONEY_PATTERN,
    description: 'Exact decimal maintenance cost; never a JSON number',
  })
  cost!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  completed_at!: string | null;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: string;
}

export class LabMaintenanceCreatedResponseDto extends LabMaintenanceResponseDto {
  @ApiProperty({ type: LabMaintenanceEquipmentResponseDto })
  lab_equipment!: LabMaintenanceEquipmentResponseDto;
}

export class LabMaintenanceListItemResponseDto extends LabMaintenanceResponseDto {
  @ApiProperty({ type: LabMaintenanceEquipmentSummaryResponseDto })
  lab_equipment!: LabMaintenanceEquipmentSummaryResponseDto;
}

export class LabMaintenancePageMetaResponseDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;
}

export class LabMaintenancePageResponseDto {
  @ApiProperty({ type: [LabMaintenanceListItemResponseDto] })
  data!: LabMaintenanceListItemResponseDto[];

  @ApiProperty({ type: LabMaintenancePageMetaResponseDto })
  meta!: LabMaintenancePageMetaResponseDto;
}
