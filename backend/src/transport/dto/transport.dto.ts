import { publishEnforcedBounds } from './transport-published-bounds';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { HasSinglePartName } from '../../common/ux/single-part-name.decorator';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsString,
  IsUUID,
  IsOptional,
  IsBoolean,
  IsEnum,
  IsInt,
  IsArray,
  IsDateString,
  IsNotEmpty,
  Matches,
  MaxLength,
  MinLength,
  Min,
  Max,
  Validate,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { DistinctStopOrdersConstraint } from './transport-distinct-stop-orders.validator';

// HH:mm or HH:mm:ss — @db.Time(6) columns reject anything else at runtime.
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
import { Type } from 'class-transformer';
import { IsExactMoney } from '../../common/exact-money.decorator';
import { TransportAssignmentListItemDto } from './transport-read-response.dto';

// ============ VEHICLES ============

/** One piece of school-required safety evidence (kinds are the school's own list). */
export class VehicleEvidenceDto {
  @ApiProperty({
    description:
      'Evidence kind, e.g. capacity, insurance, inspection, service. "capacity" is always required.',
    example: 'insurance',
    pattern: '^[a-z][a-z0-9_]{0,39}$',
  })
  @Matches(/^[a-z][a-z0-9_]{0,39}$/)
  kind!: string;

  @ApiPropertyOptional({
    description:
      'When the evidence lapses; omit for evidence that never expires',
  })
  @IsOptional()
  @IsDateString()
  expires_at?: string;

  @ApiProperty({
    description:
      'Reference to the document or record (policy number, certificate id)',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: '$property must not be blank' })
  @MaxLength(255)
  reference!: string;
}

/** Single source for the validator cap and the published `maxItems`. */
const VEHICLE_EVIDENCE_MAX_ITEMS = 20;

const EVIDENCE_PROPERTY_DOC = {
  description:
    'Safety evidence to record with the vehicle. The response reports records_complete / records_incomplete, computed against the school policy; the product never claims a vehicle is safe or fit.',
  type: () => [VehicleEvidenceDto],
  maxItems: VEHICLE_EVIDENCE_MAX_ITEMS,
};

export class CreateVehicleDto {
  @ApiProperty({
    description: 'Vehicle registration number',
    example: 'KAA 123B',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  vehicle_registration!: string;

  @ApiProperty({ description: 'Vehicle type', example: 'bus' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  vehicle_type!: string;

  @ApiProperty({ description: 'Seating capacity', example: 30, minimum: 1 })
  @IsInt()
  @Min(1)
  // capacity is an int4 column — cap well below 2^31-1 so an absurd value
  // returns 400, not a Postgres integer_out_of_range (22003) → unhandled 500.
  @Max(100000)
  capacity!: number;

  @ApiProperty({ description: 'Organization ID', format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ description: 'Vehicle make', example: 'Toyota' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  make?: string;

  @ApiPropertyOptional({ description: 'Vehicle model', example: 'HiAce' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;

  @ApiPropertyOptional({
    description: 'Year of manufacture',
    example: 2020,
    minimum: 1900,
    maximum: 2100,
  })
  @IsOptional()
  @IsInt()
  @Min(1900)
  @Max(2100)
  year?: number;

  @ApiPropertyOptional({ description: 'Vehicle status', example: 'active' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: 'Insurance policy number' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  insurance_policy?: string;

  @ApiPropertyOptional({ description: 'Insurance expiry date' })
  @IsOptional()
  @IsDateString()
  insurance_expiry?: string;

  @ApiPropertyOptional({ description: 'Fuel type', example: 'diesel' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  fuel_type?: string;

  @ApiPropertyOptional({ description: 'Vehicle condition', example: 'good' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  condition?: string;

  @ApiPropertyOptional({ description: 'Notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiProperty({
    description:
      'Client-minted id of this write. A replay of an intent that was already applied changes nothing, so a retried or stale request can never overwrite newer values or evidence.',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional(EVIDENCE_PROPERTY_DOC)
  @ValidateIf((o: CreateVehicleDto) => o.evidence !== undefined)
  @IsArray()
  @ArrayMaxSize(VEHICLE_EVIDENCE_MAX_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => VehicleEvidenceDto)
  evidence?: VehicleEvidenceDto[];
}

export class UpdateVehicleDto {
  @ApiPropertyOptional({ description: 'Vehicle registration number' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  vehicle_registration?: string;

  @ApiPropertyOptional({ description: 'Vehicle type' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  vehicle_type?: string;

  @ApiPropertyOptional({ description: 'Vehicle make' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  make?: string;

  @ApiPropertyOptional({ description: 'Vehicle model' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;

  @ApiPropertyOptional({
    description: 'Year of manufacture',
    minimum: 1900,
    maximum: 2100,
  })
  @IsOptional()
  @IsInt()
  @Min(1900)
  @Max(2100)
  year?: number;

  @ApiPropertyOptional({ description: 'Seating capacity', minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  // INV-CONTRACT-007 / INV-VERIFY-013: same transport_vehicles.capacity int4
  // as CreateVehicleDto; PATCH must not admit an overflow create rejects.
  @Max(100_000)
  capacity?: number;

  @ApiPropertyOptional({ description: 'Vehicle status' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: 'Insurance expiry date' })
  @IsOptional()
  @IsDateString()
  insurance_expiry?: string;

  @ApiPropertyOptional({ description: 'Fuel type' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  fuel_type?: string;

  @ApiPropertyOptional({ description: 'Vehicle condition' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  condition?: string;

  @ApiPropertyOptional({ description: 'Notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiProperty({
    description:
      'Client-minted id of this write. A replay of an intent that was already applied changes nothing, so a retried or stale request can never overwrite newer values or evidence.',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional(EVIDENCE_PROPERTY_DOC)
  @ValidateIf((o: UpdateVehicleDto) => o.evidence !== undefined)
  @IsArray()
  @ArrayMaxSize(VEHICLE_EVIDENCE_MAX_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => VehicleEvidenceDto)
  evidence?: VehicleEvidenceDto[];
}

// ============ DRIVERS ============

export class CreateDriverDto {
  // FR-016: at least one name part (given OR family); a single name is valid.
  @ApiProperty({
    description:
      'Driver given name. May be empty only when last_name is given; at least one name part is required.',
    example: 'John',
  })
  @IsString()
  @MaxLength(100)
  @HasSinglePartName({
    mode: 'create',
    given: 'first_name',
    family: 'last_name',
  })
  first_name!: string;

  // FR-016: optional. transport_drivers.last_name is NOT NULL VarChar(100), so
  // an absent family name defaults to '' here (the request instance is built
  // by the transforming ValidationPipe) and is persisted as ''. null is
  // rejected by @IsString.
  @ApiPropertyOptional({
    description: 'Driver family name (optional; single-part names are valid)',
    example: 'Doe',
    maxLength: 100,
    default: '',
  })
  @IsString()
  @MaxLength(100)
  last_name: string = '';

  @ApiProperty({ description: 'Phone number', example: '+254712345678' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  phone!: string;

  @ApiProperty({ description: 'License number' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  license_number!: string;

  @ApiProperty({ description: 'License expiry date' })
  @IsDateString()
  license_expiry!: string;

  @ApiProperty({ description: 'Organization ID', format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ description: 'Staff ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  staff_id?: string;

  @ApiPropertyOptional({ description: 'National ID number' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  national_id?: string;

  @ApiPropertyOptional({ description: 'License class' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  license_class?: string;

  @ApiPropertyOptional({ description: 'Driver status', example: 'active' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: 'Notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class UpdateDriverDto {
  @ApiPropertyOptional({ description: 'Driver first name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @HasSinglePartName({
    mode: 'update',
    given: 'first_name',
    family: 'last_name',
  })
  first_name?: string;

  // FR-016: '' clears the family name (single-part name).
  @ApiPropertyOptional({ description: 'Driver last name (may be empty)' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @HasSinglePartName({
    mode: 'update',
    given: 'first_name',
    family: 'last_name',
  })
  last_name?: string;

  @ApiPropertyOptional({ description: 'Phone number' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ description: 'License number' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  license_number?: string;

  @ApiPropertyOptional({ description: 'License expiry date' })
  @IsOptional()
  @IsDateString()
  license_expiry?: string;

  @ApiPropertyOptional({ description: 'Driver status' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: 'Notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

// ============ DRIVER-VEHICLE ASSIGNMENTS ============

export class AssignDriverToVehicleDto {
  @ApiProperty({ description: 'Vehicle ID to assign', format: 'uuid' })
  @IsUUID()
  vehicleId!: string;
}

// ============ ROUTES ============

export class CreateRouteDto {
  @ApiProperty({ description: 'Route name', example: 'Westlands Route' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  route_name!: string;

  // organization_id is a NOT-NULL FK the client must NOT be trusted to supply —
  // the controller stamps it from the caller's tenant (resolveTenantOrganizationId),
  // mirroring the tenant_id pattern. When a value IS supplied the service's
  // assertOrganizationInTenant validates it belongs to the caller's tenant.
  @ApiPropertyOptional({ description: 'Organization ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiPropertyOptional({ description: 'Vehicle registration for this route' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  vehicle_registration?: string;

  @ApiPropertyOptional({
    description: 'Whether route is active',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({ description: 'Route description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: 'Route code' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  route_code?: string;

  @ApiPropertyOptional({ description: 'Driver name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  driver_name?: string;

  @ApiPropertyOptional({ description: 'Driver phone' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  driver_phone?: string;

  // R68: @Min(1) — null means "unlimited", but 0/negative makes the capacity
  // guard (active >= route.capacity) always true, permanently locking every
  // student assignment to the route. Mirrors CreateVehicleDto.capacity.
  @ApiPropertyOptional({ description: 'Capacity', minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  // transport_routes.capacity is int4; keep both writers under the column.
  @Max(100_000)
  capacity?: number;

  @ApiPropertyOptional({
    description: 'Monthly fee',
    type: String,
    example: '5000.00',
    minimum: 0,
    maximum: 10_000_000,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  monthly_fee?: string;
}

export class UpdateRouteDto {
  @ApiPropertyOptional({ description: 'Route name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  route_name?: string;

  @ApiPropertyOptional({ description: 'Vehicle registration' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  vehicle_registration?: string;

  @ApiPropertyOptional({ description: 'Whether route is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({ description: 'Route description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: 'Route code' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  route_code?: string;

  @ApiPropertyOptional({ description: 'Driver name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  driver_name?: string;

  @ApiPropertyOptional({ description: 'Driver phone' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  driver_phone?: string;

  // R68: @Min(1) — 0/negative would permanently lock the route's capacity guard
  // (see CreateRouteDto.capacity); null remains the "unlimited" sentinel.
  @ApiPropertyOptional({ description: 'Capacity', minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  capacity?: number;

  @ApiPropertyOptional({
    description: 'Monthly fee',
    type: String,
    example: '5000.00',
    minimum: 0,
    maximum: 10_000_000,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  monthly_fee?: string;
}

// ============ ROUTE STOPS ============

export class CreateRouteStopDto {
  @ApiProperty({ description: 'Stop name', example: 'Westlands Junction' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  stop_name!: string;

  @ApiProperty({ description: 'Stop order / sequence number', example: 1 })
  @IsInt()
  // INV-CONTRACT-007 / INV-VERIFY-013: create ignores this legacy input and
  // derives order server-side; keep its wire bound aligned with the real
  // update/reorder writers without claiming it as a DTO-to-column path.
  @Min(1)
  @Max(10_000)
  stop_order!: number;

  @ApiPropertyOptional({ description: 'Pickup time (HH:mm or HH:mm:ss)' })
  @IsOptional()
  @IsString()
  @Matches(TIME_REGEX, { message: 'pickup_time must be HH:mm or HH:mm:ss' })
  pickup_time?: string;

  @ApiPropertyOptional({ description: 'Dropoff time (HH:mm or HH:mm:ss)' })
  @IsOptional()
  @IsString()
  @Matches(TIME_REGEX, { message: 'dropoff_time must be HH:mm or HH:mm:ss' })
  dropoff_time?: string;

  @ApiPropertyOptional({ description: 'Location description', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  location_description?: string;
}

export class UpdateRouteStopDto {
  @ApiPropertyOptional({ description: 'Stop name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  stop_name?: string;

  @ApiPropertyOptional({ description: 'Stop order' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10_000)
  stop_order?: number;

  @ApiPropertyOptional({ description: 'Pickup time (HH:mm or HH:mm:ss)' })
  @IsOptional()
  @IsString()
  @Matches(TIME_REGEX, { message: 'pickup_time must be HH:mm or HH:mm:ss' })
  pickup_time?: string;

  @ApiPropertyOptional({ description: 'Dropoff time (HH:mm or HH:mm:ss)' })
  @IsOptional()
  @IsString()
  @Matches(TIME_REGEX, { message: 'dropoff_time must be HH:mm or HH:mm:ss' })
  dropoff_time?: string;

  @ApiPropertyOptional({ description: 'Location description', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  location_description?: string;
}

export class StopOrderItemDto {
  @ApiProperty({ description: 'Stop ID', format: 'uuid' })
  @IsUUID()
  stopId!: string;

  @ApiProperty({ description: 'New order', example: 1 })
  @IsInt()
  @Min(1)
  @Max(10_000)
  order!: number;
}

export class ReorderStopsDto {
  // R14-05: each element becomes a separate route_stops.updateMany packed into
  // one $transaction, so an unbounded array holds many statements + row locks
  // for a long time. Bound 1..100, mirroring TransferAssetsDto.transfers (F-020).
  @ApiProperty({
    description: 'Array of stop order updates (1..100)',
    type: [StopOrderItemDto],
    minItems: 1,
    maxItems: 100,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100, { message: 'stops cannot exceed 100 items' })
  @ValidateNested({ each: true })
  @Type(() => StopOrderItemDto)
  @Validate(DistinctStopOrdersConstraint)
  stops!: StopOrderItemDto[];
}

// ============ STUDENT ASSIGNMENTS ============

export class AssignStudentDto {
  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiPropertyOptional({
    description:
      'Route ID. Exactly one assignment mode applies: route mode (routeId required, tripId absent) or trip mode (tripId, consentRef and intentId required; routeId, when sent, must still be a UUID).',
    format: 'uuid',
  })
  @ValidateIf((o: AssignStudentDto) => o.tripId == null || o.routeId != null)
  @IsUUID()
  routeId?: string;

  @ApiPropertyOptional({ description: 'Stop ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  stopId?: string;

  @ApiPropertyOptional({
    description:
      'Assign the learner to this trip: capacity, vehicle records, custody and consent are checked in one serializable transaction.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  tripId?: string;

  @ApiPropertyOptional({
    description:
      'Reference to the recorded guardian consent (required with tripId)',
    maxLength: 100,
  })
  @ValidateIf((o: AssignStudentDto) => o.tripId != null)
  @IsString()
  @MinLength(1)
  @Matches(/\S/, { message: '$property must not be blank' })
  @MaxLength(100)
  consentRef?: string;

  @ApiPropertyOptional({
    description:
      'Idempotency intent id (required with tripId); a replay returns the first assignment',
    format: 'uuid',
  })
  @ValidateIf((o: AssignStudentDto) => o.tripId != null)
  @IsUUID()
  intentId?: string;
}

export enum AssignmentActiveFilter {
  TRUE = 'true',
  FALSE = 'false',
}

/** Page-size ceiling for the assignments list (AGENTS.md: max 100). */
export const ASSIGNMENT_LIST_MAX_LIMIT = 100;

export class TransportAssignmentListQueryDto {
  @ApiPropertyOptional({ description: 'Only this route', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  routeId?: string;

  @ApiPropertyOptional({ description: 'Only this student', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    enum: AssignmentActiveFilter,
    description: 'Active assignments only (default true) or ended ones',
  })
  @IsOptional()
  @IsEnum(AssignmentActiveFilter)
  active?: AssignmentActiveFilter;

  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 100000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page?: number;

  @ApiPropertyOptional({
    default: 25,
    minimum: 1,
    maximum: ASSIGNMENT_LIST_MAX_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // FR-014: numeric literal (== ASSIGNMENT_LIST_MAX_LIMIT) so the route inventory reads the cap.
  @Max(100)
  limit?: number;
}

export class AssignmentPageMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
}

export class AssignmentPageResponseDto {
  @ApiProperty({
    type: () => [TransportAssignmentListItemDto],
    description: 'Assignments with student identity, route and stop',
  })
  data!: TransportAssignmentListItemDto[];
  @ApiProperty({ type: () => AssignmentPageMetaDto })
  meta!: AssignmentPageMetaDto;
}

publishEnforcedBounds(
  AssignDriverToVehicleDto,
  AssignStudentDto,
  CreateDriverDto,
  CreateRouteDto,
  CreateRouteStopDto,
  CreateVehicleDto,
  ReorderStopsDto,
  StopOrderItemDto,
  TransportAssignmentListQueryDto,
  UpdateDriverDto,
  UpdateRouteDto,
  UpdateRouteStopDto,
  UpdateVehicleDto,
  VehicleEvidenceDto,
);
