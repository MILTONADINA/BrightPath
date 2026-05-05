import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsNumber,
  IsInt,
  IsDateString,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';

// ============ EQUIPMENT ============

export class CreateEquipmentDto {
  @ApiProperty({ description: 'Equipment name', example: 'Microscope' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ description: 'Asset code', example: 'LAB-001' })
  @IsString()
  @IsNotEmpty()
  asset_code!: string;

  @ApiPropertyOptional({ description: 'Organization ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiPropertyOptional({ description: 'Category', example: 'optics' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({
    description: 'Equipment status',
    example: 'operational',
  })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Location', example: 'Lab A' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'Purchase date' })
  @IsOptional()
  @IsDateString()
  purchase_date?: string;

  @ApiPropertyOptional({ description: 'Purchase price' })
  @IsOptional()
  @IsNumber()
  purchase_price?: number;

  @ApiPropertyOptional({ description: 'Warranty expiry date' })
  @IsOptional()
  @IsDateString()
  warranty_expiry?: string;

  @ApiPropertyOptional({ description: 'Last maintenance date' })
  @IsOptional()
  @IsDateString()
  last_maintenance?: string;

  @ApiPropertyOptional({ description: 'Next maintenance due date' })
  @IsOptional()
  @IsDateString()
  next_maintenance_due?: string;

  @ApiPropertyOptional({ description: 'Notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateEquipmentDto {
  @ApiPropertyOptional({ description: 'Equipment name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: 'Asset code' })
  @IsOptional()
  @IsString()
  asset_code?: string;

  @ApiPropertyOptional({ description: 'Category' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ description: 'Status' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Location' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'Notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateEquipmentStatusDto {
  @ApiProperty({ description: 'New status', example: 'operational' })
  @IsString()
  @IsNotEmpty()
  status!: string;
}

// ============ MAINTENANCE ============

export class CreateMaintenanceDto {
  @ApiProperty({ description: 'Equipment ID', format: 'uuid' })
  @IsUUID()
  equipment_id!: string;

  @ApiProperty({ description: 'Maintenance type', example: 'calibration' })
  @IsString()
  @IsNotEmpty()
  type!: string;

  @ApiProperty({ description: 'Scheduled date' })
  @IsDateString()
  scheduled_date!: string;

  @ApiPropertyOptional({ description: 'Description of maintenance needed' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Status', example: 'pending' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Performed by / technician name' })
  @IsOptional()
  @IsString()
  performed_by?: string;

  @ApiPropertyOptional({ description: 'Cost estimate', example: 5000 })
  @IsOptional()
  @IsNumber()
  cost?: number;

  @ApiPropertyOptional({ description: 'Notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

// ============ CHEMICALS ============

export class CreateChemicalDto {
  @ApiProperty({ description: 'Chemical name', example: 'Hydrochloric Acid' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ description: 'Chemical formula', example: 'HCl' })
  @IsOptional()
  @IsString()
  formula?: string;

  @ApiPropertyOptional({ description: 'Category', example: 'acids' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ description: 'Quantity in stock', example: 50 })
  @IsOptional()
  @IsNumber()
  quantity?: number;

  @ApiPropertyOptional({ description: 'Unit of measurement', example: 'mL' })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional({
    description: 'Storage location',
    example: 'Cabinet B',
  })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'Hazard class', example: 'corrosive' })
  @IsOptional()
  @IsString()
  hazard_class?: string;

  @ApiPropertyOptional({ description: 'Storage requirements' })
  @IsOptional()
  @IsString()
  storage_requirements?: string;

  @ApiPropertyOptional({ description: 'Expiry date' })
  @IsOptional()
  @IsDateString()
  expiry_date?: string;

  @ApiPropertyOptional({ description: 'Notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateChemicalDto {
  @ApiPropertyOptional({ description: 'Chemical name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: 'Chemical formula' })
  @IsOptional()
  @IsString()
  formula?: string;

  @ApiPropertyOptional({ description: 'Category' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ description: 'Quantity in stock' })
  @IsOptional()
  @IsNumber()
  quantity?: number;

  @ApiPropertyOptional({ description: 'Unit of measurement' })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional({ description: 'Storage location' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'Hazard class' })
  @IsOptional()
  @IsString()
  hazard_class?: string;

  @ApiPropertyOptional({ description: 'Expiry date' })
  @IsOptional()
  @IsDateString()
  expiry_date?: string;

  @ApiPropertyOptional({ description: 'Notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}
