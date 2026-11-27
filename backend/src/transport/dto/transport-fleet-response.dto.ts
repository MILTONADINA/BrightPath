import { ApiProperty } from '@nestjs/swagger';
import { TransportDriverRowDto } from './transport-driver-response.dto';
import { TransportVehicleRowDto } from './transport-read-response.dto';

/** The driver columns a vehicle read selects (DRIVER_SUMMARY_SELECT). */
export class TransportDriverSummaryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() first_name!: string;
  @ApiProperty() last_name!: string;
  @ApiProperty() phone!: string;
  @ApiProperty() license_number!: string;
  @ApiProperty({ type: String, nullable: true }) status!: string | null;
}

/** A driver_vehicle_assignments row (date-only columns serialize as ISO instants). */
export class TransportDriverVehicleAssignmentRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) driver_id!: string;
  @ApiProperty({ format: 'uuid' }) vehicle_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  route_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) assignment_date!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  end_date!: string | null;
  @ApiProperty({ type: Boolean, nullable: true }) is_primary!: boolean | null;
  @ApiProperty({ type: String, nullable: true }) notes!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

export class TransportVehicleAssignmentWithDriverDto extends TransportDriverVehicleAssignmentRowDto {
  @ApiProperty({ type: () => TransportDriverSummaryDto })
  transport_drivers!: TransportDriverSummaryDto;
}

export class TransportDriverAssignmentWithVehicleDto extends TransportDriverVehicleAssignmentRowDto {
  @ApiProperty({ type: () => TransportVehicleRowDto })
  transport_vehicles!: TransportVehicleRowDto;
}

/** One listed vehicle: the row, its derived service_due flag and its driver assignments. */
export class TransportVehicleListItemDto extends TransportVehicleRowDto {
  @ApiProperty({
    description: 'Derived: next_service_due has arrived (tenant-local day)',
  })
  service_due!: boolean;
  @ApiProperty({ type: () => [TransportVehicleAssignmentWithDriverDto] })
  driver_vehicle_assignments!: TransportVehicleAssignmentWithDriverDto[];
}

/** A driver row with its assignments (and each assigned vehicle). */
export class TransportDriverDetailDto extends TransportDriverRowDto {
  @ApiProperty({ type: () => [TransportDriverAssignmentWithVehicleDto] })
  driver_vehicle_assignments!: TransportDriverAssignmentWithVehicleDto[];
}

export class TransportDriverPageMetaDto {
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() total!: number;
  @ApiProperty() hasMore!: boolean;
}

export class TransportDriverPageResponseDto {
  @ApiProperty({ type: () => [TransportDriverDetailDto] })
  items!: TransportDriverDetailDto[];
  @ApiProperty({ type: () => TransportDriverPageMetaDto })
  meta!: TransportDriverPageMetaDto;
}
