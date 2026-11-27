import { ApiProperty } from '@nestjs/swagger';

/** Response of GET /transport/officer-stats (dashboard headline counters). */
export class TransportOfficerStatsResponseDto {
  @ApiProperty({ type: Number, minimum: 0 })
  totalVehicles!: number;

  @ApiProperty({ type: Number, minimum: 0 })
  activeRoutes!: number;

  @ApiProperty({
    type: Number,
    minimum: 0,
    description: 'Trips scheduled for the tenant-local current day',
  })
  todayTrips!: number;

  @ApiProperty({
    type: Number,
    minimum: 0,
    description: 'Vehicles whose next service is due on or before today',
  })
  needsService!: number;
}
