import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VehicleBlockerDto } from './transport-trips.dto';

/** The records verdict reported with a vehicle (no vehicle id: it is the row's). */
export class VehicleRecordsVerdictDto {
  @ApiProperty({ enum: ['records_complete', 'records_incomplete'] })
  status!: string;
  @ApiProperty({ enum: ['records complete', 'records incomplete'] })
  label!: string;
  @ApiProperty({
    description: 'False while the records are incomplete: no new assignment',
  })
  assignable!: boolean;
  @ApiProperty({ type: () => [VehicleBlockerDto] })
  blockers!: VehicleBlockerDto[];
}

/** A transport_vehicles row as the wire carries it. */
export class TransportVehicleRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() vehicle_registration!: string;
  @ApiProperty() vehicle_type!: string;
  @ApiProperty({ type: String, nullable: true }) make!: string | null;
  @ApiProperty({ type: String, nullable: true }) model!: string | null;
  @ApiProperty({ type: Number, nullable: true }) year!: number | null;
  @ApiProperty() capacity!: number;
  @ApiProperty({ type: String, nullable: true })
  insurance_policy!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  insurance_expiry!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  last_service_date!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  next_service_due!: string | null;
  @ApiProperty({ type: String, nullable: true }) status!: string | null;
  @ApiProperty({ type: String, nullable: true }) condition!: string | null;
  @ApiProperty({ type: String, nullable: true }) fuel_type!: string | null;
  @ApiProperty({ type: String, nullable: true }) notes!: string | null;
  @ApiProperty({ type: Number, nullable: true })
  current_mileage!: number | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

/** A vehicle row together with its records status. */
export class TransportVehicleWithRecordsResponseDto extends TransportVehicleRowDto {
  @ApiProperty({ type: () => VehicleRecordsVerdictDto })
  records!: VehicleRecordsVerdictDto;
}

/** A stop on a route; pickup/dropoff are time-of-day values. */
export class TransportRouteStopRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) route_id!: string;
  @ApiProperty() stop_name!: string;
  @ApiProperty() stop_order!: number;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  pickup_time!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  dropoff_time!: string | null;
  @ApiProperty({ type: String, nullable: true })
  location_description!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  updated_at!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  tenant_id!: string | null;
}

/** The route row itself. `monthly_fee` is an exact decimal string. */
export class TransportRouteRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() route_name!: string;
  @ApiProperty({ type: String, nullable: true }) route_code!: string | null;
  @ApiProperty({ type: String, nullable: true }) description!: string | null;
  @ApiProperty({ type: String, nullable: true })
  vehicle_registration!: string | null;
  @ApiProperty({ type: String, nullable: true }) driver_name!: string | null;
  @ApiProperty({ type: String, nullable: true }) driver_phone!: string | null;
  @ApiProperty({ type: Number, nullable: true }) capacity!: number | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Exact decimal; never a JSON number',
  })
  monthly_fee!: string | null;
  @ApiProperty() is_active!: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

export class TransportPublicationDto {
  @ApiProperty({ enum: ['published', 'draft'] }) state!: string;
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Latest published version; null while the route is a draft',
  })
  version!: number | null;
}

export class AssignedStudentIdentityDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() first_name!: string;
  @ApiProperty() last_name!: string;
  @ApiProperty({ type: String, nullable: true })
  admission_number!: string | null;
  @ApiProperty({
    type: 'object',
    nullable: true,
    properties: { full_name: { type: 'string', nullable: true } },
  })
  profiles!: { full_name: string | null } | null;
}

/** One enrolment row with the student identity (the roster of a published route). */
export class TransportRosterAssignmentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) route_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  stop_id!: string | null;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) start_date!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  end_date!: string | null;
  @ApiProperty() is_active!: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
  @ApiProperty({ type: () => AssignedStudentIdentityDto })
  students!: AssignedStudentIdentityDto;
}

/** A route with its stops, publication state and (once published) its roster. */
export class TransportRouteDetailResponseDto extends TransportRouteRowDto {
  @ApiProperty({ type: () => [TransportRouteStopRowDto] })
  route_stops!: TransportRouteStopRowDto[];
  @ApiPropertyOptional({
    type: () => [TransportRosterAssignmentDto],
    description:
      'Present only for staff and only once a version is published. At most the first 100 rows, oldest first; GET /transport/assignments pages the whole roster.',
  })
  transport_assignments?: TransportRosterAssignmentDto[];
  @ApiProperty({ type: () => TransportPublicationDto })
  publication!: TransportPublicationDto;
}

/** One listed enrolment: the row, the student identity, the route and the stop. */
export class TransportAssignmentListItemDto extends TransportRosterAssignmentDto {
  @ApiProperty({ type: () => TransportRouteRowDto })
  transport_routes!: TransportRouteRowDto;
  @ApiProperty({ type: () => TransportRouteStopRowDto, nullable: true })
  route_stops!: TransportRouteStopRowDto | null;
}

export class TransportRouteListCountDto {
  @ApiProperty({ description: 'Active enrolments of non-deleted students' })
  transport_assignments!: number;
}

/** One listed route: the row, its ordered stops and the active rider count. */
export class TransportRouteListItemDto extends TransportRouteRowDto {
  @ApiProperty({ type: () => [TransportRouteStopRowDto] })
  route_stops!: TransportRouteStopRowDto[];
  @ApiProperty({ type: () => TransportRouteListCountDto })
  _count!: TransportRouteListCountDto;
}

export class TransportRoutePageMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Opaque cursor for the next page; null on the last page',
  })
  nextCursor!: string | null;
}

export class TransportRoutePageResponseDto {
  @ApiProperty({ type: () => [TransportRouteListItemDto] })
  data!: TransportRouteListItemDto[];
  @ApiProperty({ type: () => TransportRoutePageMetaDto })
  meta!: TransportRoutePageMetaDto;
}
