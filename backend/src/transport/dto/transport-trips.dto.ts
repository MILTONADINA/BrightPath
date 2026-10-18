import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';

// The portal sends "" for an unselected optional UUID (e.g. no route/driver
// picked). Map "" -> undefined so @IsOptional skips validation instead of
// @IsUUID rejecting it with a 400.
const emptyToUndefined = ({ value }: { value: unknown }) =>
  value === '' ? undefined : value;
import {
  IsString,
  IsOptional,
  IsUUID,
  IsInt,
  IsIn,
  IsNumber,
  IsDateString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';

export const TRIP_STATUSES = [
  'scheduled',
  'in_progress',
  'completed',
  'cancelled',
] as const;

// ============ TRIPS ============

export class CreateTripDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  vehicle_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID()
  route_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID()
  driver_id?: string;

  @ApiProperty({ example: '2026-07-14' })
  @IsDateString()
  trip_date!: string;

  @ApiPropertyOptional({ example: '08:00' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  departure_time?: string;

  @ApiPropertyOptional({ example: '09:15' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  arrival_time?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  purpose?: string;

  @ApiPropertyOptional({ enum: TRIP_STATUSES, default: 'scheduled' })
  @IsOptional()
  @IsIn(TRIP_STATUSES)
  status?: (typeof TRIP_STATUSES)[number];

  @ApiPropertyOptional({ example: 32 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  passengers?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class UpdateTripDto {
  @ApiPropertyOptional({ enum: TRIP_STATUSES })
  @IsOptional()
  @IsIn(TRIP_STATUSES)
  status?: (typeof TRIP_STATUSES)[number];

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID()
  route_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID()
  driver_id?: string;

  @ApiPropertyOptional({ example: '2026-07-14' })
  @IsOptional()
  @IsDateString()
  trip_date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  departure_time?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  arrival_time?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  purpose?: string;

  @ApiPropertyOptional({ example: 32 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  passengers?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

// ============ FUEL LOGS ============

export class CreateFuelLogDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  vehicle_id!: string;

  @ApiProperty({ example: '2026-07-14' })
  @IsDateString()
  date!: string;

  // Upper bounds match the DB columns (liters Decimal(10,2), cost Decimal(12,2))
  // so an over-large value 400s at validation instead of a Postgres numeric
  // overflow (22003) surfacing as a 500.
  @ApiProperty({ example: 45.5 })
  @IsNumber()
  @Min(0)
  @Max(99_999_999.99)
  liters!: number;

  @ApiProperty({ example: '6800.00', type: String })
  @IsExactMoney({ min: '0', max: '9999999999.99' })
  cost!: string;

  @ApiPropertyOptional({ example: 84210 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  odometer_reading?: number;

  @ApiPropertyOptional({ example: 'diesel' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  fuel_type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  station?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  receipt_number?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class ListLimitQueryDto {
  @ApiPropertyOptional({ default: 20, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}
