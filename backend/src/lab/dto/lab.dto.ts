import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsNumber,
  IsDateString,
  IsNotEmpty,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';
import { toCalendarDayIso } from './calendar-date.helper';

/**
 * F0914: every date field below maps to a `@db.Date` (calendar-day) column and
 * is spread straight into Prisma by the controllers. `@IsDateString()` accepts
 * the `YYYY-MM-DD` the date pickers submit, but Prisma rejects a date-only
 * string ("premature end of input. Expected ISO-8601 DateTime"), so the request
 * 400s with nothing written. Normalise to UTC midnight BEFORE validation; the
 * transform never widens what `@IsDateString()` accepts.
 */
const CalendarDate = () => Transform(({ value }) => toCalendarDayIso(value));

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
  @MaxLength(100)
  asset_code!: string;

  @ApiPropertyOptional({ description: 'Organization ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiPropertyOptional({ description: 'Category', example: 'optics' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional({
    description: 'Equipment status',
    example: 'operational',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: 'Location', example: 'Lab A' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiPropertyOptional({ description: 'Purchase date' })
  @IsOptional()
  @CalendarDate()
  @IsDateString()
  purchase_date?: string;

  @ApiPropertyOptional({
    description: 'Exact decimal purchase price',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  purchase_price?: string;

  @ApiPropertyOptional({ description: 'Warranty expiry date' })
  @IsOptional()
  @CalendarDate()
  @IsDateString()
  warranty_expiry?: string;

  @ApiPropertyOptional({ description: 'Last maintenance date' })
  @IsOptional()
  @CalendarDate()
  @IsDateString()
  last_maintenance?: string;

  @ApiPropertyOptional({ description: 'Next maintenance due date' })
  @IsOptional()
  @CalendarDate()
  @IsDateString()
  next_maintenance_due?: string;

  @ApiPropertyOptional({ description: 'Notes' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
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
  @MaxLength(100)
  asset_code?: string;

  @ApiPropertyOptional({ description: 'Category' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional({ description: 'Status' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: 'Location' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiPropertyOptional({ description: 'Notes' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}

export class UpdateEquipmentStatusDto {
  @ApiProperty({ description: 'New status', example: 'operational' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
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
  @MaxLength(50)
  type!: string;

  @ApiProperty({ description: 'Scheduled date' })
  @CalendarDate()
  @IsDateString()
  scheduled_date!: string;

  @ApiPropertyOptional({ description: 'Description of maintenance needed' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ description: 'Status', example: 'pending' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: 'Performed by / technician name' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  performed_by?: string;

  @ApiPropertyOptional({
    description: 'Exact decimal maintenance cost estimate',
    type: String,
    example: '5000.00',
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '99999999.99' })
  cost?: string;

  @ApiPropertyOptional({ description: 'Notes' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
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
  @MaxLength(100)
  formula?: string;

  @ApiPropertyOptional({ description: 'Category', example: 'acids' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional({ description: 'Quantity in stock', example: 50 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000)
  quantity?: number;

  @ApiPropertyOptional({ description: 'Unit of measurement', example: 'mL' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  unit?: string;

  @ApiPropertyOptional({
    description: 'Storage location',
    example: 'Cabinet B',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiPropertyOptional({ description: 'Hazard class', example: 'corrosive' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  hazard_class?: string;

  @ApiPropertyOptional({ description: 'Storage requirements' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  storage_requirements?: string;

  @ApiPropertyOptional({ description: 'Expiry date' })
  @IsOptional()
  @CalendarDate()
  @IsDateString()
  expiry_date?: string;

  @ApiPropertyOptional({ description: 'Notes' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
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
  @MaxLength(100)
  formula?: string;

  @ApiPropertyOptional({ description: 'Category' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional({ description: 'Quantity in stock' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000)
  quantity?: number;

  @ApiPropertyOptional({ description: 'Unit of measurement' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  unit?: string;

  @ApiPropertyOptional({ description: 'Storage location' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiPropertyOptional({ description: 'Hazard class' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  hazard_class?: string;

  @ApiPropertyOptional({ description: 'Expiry date' })
  @IsOptional()
  @CalendarDate()
  @IsDateString()
  expiry_date?: string;

  @ApiPropertyOptional({ description: 'Notes' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}
