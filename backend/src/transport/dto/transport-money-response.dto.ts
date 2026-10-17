import { ApiProperty } from '@nestjs/swagger';

const EXACT_MONEY_PATTERN = '^\\d+\\.\\d{2}$';

export class TransportFuelLogResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  vehicle_id!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  date!: string;

  @ApiProperty({ description: 'Fuel volume, not a monetary value' })
  liters!: number;

  @ApiProperty({
    type: String,
    pattern: EXACT_MONEY_PATTERN,
    description: 'Exact decimal fuel cost; never a JSON number',
  })
  cost!: string;

  @ApiProperty({ type: Number, nullable: true })
  odometer_reading!: number | null;

  @ApiProperty({ type: String, nullable: true })
  fuel_type!: string | null;

  @ApiProperty({ type: String, nullable: true })
  station!: string | null;

  @ApiProperty({ type: String, nullable: true })
  receipt_number!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  recorded_by!: string | null;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

export class TransportStatsResponseDto {
  @ApiProperty()
  totalVehicles!: number;

  @ApiProperty()
  activeVehicles!: number;

  @ApiProperty()
  totalDrivers!: number;

  @ApiProperty()
  activeDrivers!: number;

  @ApiProperty()
  totalRoutes!: number;

  @ApiProperty()
  activeRoutes!: number;

  @ApiProperty()
  studentsUsingTransport!: number;

  @ApiProperty()
  totalStops!: number;

  @ApiProperty()
  totalStudents!: number;

  @ApiProperty({
    type: String,
    pattern: EXACT_MONEY_PATTERN,
    description: 'Exact monthly transport revenue; never a JSON number',
  })
  monthlyRevenue!: string;

  @ApiProperty({ type: String, nullable: true, pattern: '^[A-Z]{3}$' })
  currency!: string | null;
}
