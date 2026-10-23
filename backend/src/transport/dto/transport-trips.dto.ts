import { publishEnforcedBounds } from './transport-published-bounds';
import { applyDecorators } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';

// The portal sends "" for an unselected optional UUID (e.g. no route/driver
// picked). Map "" -> undefined so @IsOptional skips validation instead of
// @IsUUID rejecting it with a 400.
// The database CHECKs reject btrim(x) = '' on reference columns; a whitespace-only
// string must answer 400 here, not a 500 from the CHECK.
const NOT_BLANK = /\S/;
const NOT_BLANK_MSG = '$property must not be blank';

const emptyToUndefined = ({ value }: { value: unknown }) =>
  value === '' ? undefined : value;
import {
  IsBoolean,
  IsString,
  IsOptional,
  IsUUID,
  IsInt,
  IsIn,
  IsNumber,
  IsDateString,
  Matches,
  ValidateIf,
  Max,
  MaxLength,
  MinLength,
  Min,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';
import {
  TransportConflictResponse,
  TransportUnavailableResponse,
} from '../transport-conflict-response.swagger';

export const TRIP_STATUSES = [
  'scheduled',
  'in_progress',
  'completed',
  'cancelled',
] as const;

// ============ TRIPS ============

export class CreateTripDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client-generated id of this create. A replay with the same id returns the committed trip; the same id with a different payload is a 409 TRANSPORT.INTENT.CONFLICT.',
  })
  @IsUUID()
  intent_id!: string;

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
  @ValidateIf((o: UpdateTripDto) => o.route_id !== undefined)
  @IsUUID()
  route_id?: string;

  // No "" -> undefined coercion on an UPDATE: an empty string would silently
  // mean "no change" and answer 200 for a repoint the caller asked for.
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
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

/** Page-size ceiling for transport list endpoints (AGENTS.md: max 100). */
export const TRANSPORT_LIST_MAX_LIMIT = 100;

export class ListLimitQueryDto {
  @ApiPropertyOptional({
    default: 20,
    minimum: 1,
    maximum: TRANSPORT_LIST_MAX_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(TRANSPORT_LIST_MAX_LIMIT)
  limit?: number;
}

/** Trip history is paged: clients request page 2.. until a short page. */
export class ListTripsQueryDto extends ListLimitQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  page?: number;
}

/** Fuel logs are paged like trips: clients request page 2.. until a short page. */
export class ListFuelLogsQueryDto extends ListTripsQueryDto {}

/** Today's trips are paged: clients request page 2.. until a short page. */
export class TodayTripsQueryDto {
  @ApiPropertyOptional({
    default: 100,
    minimum: 1,
    maximum: TRANSPORT_LIST_MAX_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(TRANSPORT_LIST_MAX_LIMIT)
  limit?: number;

  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  page?: number;
}

// ============ CUSTODY (boarding, alighting, handover) ============

/** Boarding is its own transition against the current trip (never implied by an assignment). */
export class RecordBoardingDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client-generated event id; replaying it returns the recorded event',
  })
  @IsUUID()
  event_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ example: '2026-10-12T06:40:00.000Z' })
  @IsDateString()
  captured_at!: string;

  @ApiPropertyOptional({
    description: 'Whether a location was captured; coordinates are never sent',
  })
  @IsOptional()
  @IsBoolean()
  location_present?: boolean;

  @ApiPropertyOptional({
    description: 'Coarse stop label only',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  stop_label?: string;
}

/** Release to a verified recipient; a boarded flag or a phone number never authorizes it. */
export class RecordAlightingDto extends RecordBoardingDto {
  @ApiProperty({
    enum: ['confirmed', 'uncertain'],
    description: '"uncertain" records a handover that could not be confirmed',
  })
  @IsIn(['confirmed', 'uncertain'])
  outcome!: 'confirmed' | 'uncertain';

  @ApiPropertyOptional({
    description: 'Reference of the recipient on the current handover authority',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @Matches(NOT_BLANK, { message: NOT_BLANK_MSG })
  @MaxLength(100)
  recipient_ref?: string;

  @ApiPropertyOptional({
    description:
      'Reference of the recipient verification (ID check, code, ...)',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @Matches(NOT_BLANK, { message: NOT_BLANK_MSG })
  @MaxLength(100)
  verification_ref?: string;

  @ApiPropertyOptional({
    description:
      'Accepted only to be ignored: a stored phone number never authorizes release',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  recipient_phone?: string;
}

/** A named officer, other than the recorder, clears an uncertain handover. */
export class ResolveHandoverDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client id of the resolution event',
  })
  @IsUUID()
  resolution_id!: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @MinLength(1)
  @Matches(NOT_BLANK, { message: NOT_BLANK_MSG })
  @MaxLength(1000)
  reason!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @Matches(NOT_BLANK, { message: NOT_BLANK_MSG })
  @MaxLength(100)
  verification_ref!: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @Matches(NOT_BLANK, { message: NOT_BLANK_MSG })
  @MaxLength(100)
  recipient_ref?: string;
}

// ============ INCIDENTS ============

const TOKEN = /^[a-z][a-z0-9_]{1,39}$/;

/** An incident is a report with minimum location and child data, never a finding. */
export class RecordIncidentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client-generated report id (replay key)',
  })
  @IsUUID()
  id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  trip_id!: string;

  @ApiProperty({
    example: 'breakdown',
    description: 'Lower-case token',
    pattern: TOKEN.source,
  })
  @Matches(TOKEN)
  kind!: string;

  @ApiPropertyOptional({ maxLength: 2000, description: 'Sensitive free text' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  summary?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  student_id?: string;

  @ApiProperty({ example: '2026-10-12T07:05:00.000Z' })
  @IsDateString()
  captured_at!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  location_present?: boolean;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  stop_label?: string;
}

/** Records who escalated, to which authority class, when and why; no outbound call is made. */
export class EscalateIncidentDto {
  @ApiProperty({ format: 'uuid', description: 'Idempotency intent id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    example: 'emergency_services',
    description: 'Lower-case token',
    pattern: TOKEN.source,
  })
  @Matches(TOKEN)
  authority_class!: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @MinLength(1)
  @Matches(NOT_BLANK, { message: NOT_BLANK_MSG })
  @MaxLength(1000)
  reason!: string;
}

export class IncidentListQueryDto {
  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque cursor from meta.nextCursor' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  after?: string;
}

// ============ ROUTE VERSIONS ============

export class PublishRouteDto {
  @ApiProperty({ format: 'uuid', description: 'Idempotency intent id' })
  @IsUUID()
  intent_id!: string;
}

export class RouteVersionListQueryDto {
  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Return versions older than this one' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  before_version?: number;
}

// ============ RESPONSES (published OpenAPI schemas, INV-CONTRACT-023) ============

const CUSTODY_KINDS = [
  'boarded',
  'alighted',
  'uncertain',
  'uncertain_resolved',
];

export class CustodyEventDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
  @ApiProperty({ format: 'uuid' })
  tripId!: string;
  @ApiProperty({ format: 'uuid' })
  studentId!: string;
  @ApiProperty({ enum: CUSTODY_KINDS })
  kind!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  capturedAt!: Date;
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The uncertain event a resolution clears',
  })
  resolvesEventId?: string;
}

export class BoardingResponseDto {
  @ApiProperty({ type: () => CustodyEventDto })
  event!: CustodyEventDto;
  @ApiProperty({
    description: 'True when the learner was already recorded as boarded',
  })
  duplicate!: boolean;
  @ApiProperty({
    description: 'Always true: the app never replaces the physical headcount',
  })
  physicalHeadcountRequired!: boolean;
  @ApiProperty()
  headcountPrompt!: string;
}

export class AlightingResponseDto {
  @ApiProperty({ type: () => CustodyEventDto })
  event!: CustodyEventDto;
  @ApiProperty({ enum: ['alighted', 'uncertain'] })
  state!: string;
  @ApiProperty({
    description: 'True when the one prior transition was returned',
  })
  duplicate!: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Shown while a handover is uncertain',
  })
  message!: string | null;
}

export class HandoverResolutionResponseDto {
  @ApiProperty({ type: () => CustodyEventDto })
  event!: CustodyEventDto;
  @ApiProperty({ enum: ['alighted'] })
  state!: string;
  @ApiProperty()
  duplicate!: boolean;
}

export class ManifestLearnerDto {
  @ApiProperty({ format: 'uuid' })
  studentId!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty()
  admissionNumber!: string;
  @ApiProperty({ enum: ['assigned', 'boarded', 'alighted', 'uncertain'] })
  state!: string;
}

export class ManifestCountsDto {
  @ApiProperty() total!: number;
  @ApiProperty() assigned!: number;
  @ApiProperty() boarded!: number;
  @ApiProperty() alighted!: number;
  @ApiProperty() uncertain!: number;
}

export class ManifestResponseDto {
  @ApiProperty({ format: 'uuid' })
  tripId!: string;
  @ApiProperty({ type: String, format: 'date' })
  tripDate!: Date;
  @ApiProperty({ type: () => [ManifestLearnerDto] })
  learners!: ManifestLearnerDto[];
  @ApiProperty({ type: () => ManifestCountsDto })
  counts!: ManifestCountsDto;
  @ApiProperty({ example: '11 of 12 learners recorded' })
  progressText!: string;
  @ApiProperty({ description: 'Always true: the physical headcount remains' })
  physicalHeadcountRequired!: boolean;
  @ApiProperty()
  headcountPrompt!: string;
  @ApiProperty({
    description: 'More learners assigned than the vehicle capacity',
  })
  overCapacity!: boolean;
}

export class IncidentLocationDto {
  @ApiProperty() present!: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Coarse stop label only',
  })
  label!: string | null;
}

export class IncidentReportDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tripId!: string;
  @ApiProperty() kind!: string;
  @ApiProperty({ enum: ['report'] }) recordKind!: string;
  @ApiProperty({ description: 'Always false: a report is not a finding' })
  isFinding!: boolean;
  @ApiProperty({ enum: ['unconfirmed'] }) safetyStatus!: string;
  @ApiProperty({
    enum: ['never'],
    description: 'Recording never contacts police or any external party',
  })
  outboundContact!: string;
  @ApiProperty({ enum: ['none', 'escalated'] }) escalationState!: string;
  @ApiProperty({ type: () => IncidentLocationDto })
  location!: IncidentLocationDto;
  @ApiProperty({ type: String, format: 'date-time' }) capturedAt!: Date;
}

export class RecordIncidentResponseDto {
  @ApiProperty({ type: () => IncidentReportDto }) incident!: IncidentReportDto;
  @ApiProperty({ description: 'True when the stored report was returned' })
  duplicate!: boolean;
}

export class IncidentListItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tripId!: string;
  @ApiProperty() kind!: string;
  @ApiProperty({ enum: ['none', 'escalated'] }) escalationState!: string;
  @ApiProperty({ type: () => IncidentLocationDto })
  location!: IncidentLocationDto;
  @ApiProperty({ type: String, format: 'date-time' }) capturedAt!: Date;
}

export class IncidentListMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class IncidentListResponseDto {
  @ApiProperty({
    type: () => [IncidentListItemDto],
    description: 'Minimum fields; no incident text',
  })
  data!: IncidentListItemDto[];
  @ApiProperty({ type: () => IncidentListMetaDto }) meta!: IncidentListMetaDto;
}

export class EscalationRecordDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) incidentId!: string;
  @ApiProperty() authorityClass!: string;
  @ApiProperty({ type: String, format: 'date-time' }) escalatedAt!: Date;
}

export class EscalatedIncidentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: ['escalated'] }) escalationState!: string;
}

export class EscalationResponseDto {
  @ApiProperty({ type: () => EscalationRecordDto })
  escalation!: EscalationRecordDto;
  @ApiProperty({ type: () => EscalatedIncidentDto })
  incident!: EscalatedIncidentDto;
  @ApiProperty({
    enum: ['never'],
    description: 'The server makes no outbound call',
  })
  outboundContact!: string;
  @ApiProperty({ description: 'True when the first escalation was returned' })
  duplicate!: boolean;
}

export class MinimumStopDto {
  @ApiProperty() order!: number;
  @ApiProperty({ description: 'Coarse stop label' }) label!: string;
  @ApiProperty({ type: String, nullable: true, example: '06:40' }) pickupTime!:
    string | null;
  @ApiProperty({ type: String, nullable: true, example: '14:55' })
  dropoffTime!: string | null;
}

export class RoutePublicationDto {
  @ApiProperty({ format: 'uuid' }) routeId!: string;
  @ApiProperty({ enum: ['published'] }) state!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) publishedAt!: Date;
  @ApiProperty({
    type: () => [MinimumStopDto],
    description: 'Stops and times only; never a learner or an address',
  })
  stops!: MinimumStopDto[];
  @ApiProperty({
    description: 'True when the first publication for this intent was returned',
  })
  replayed!: boolean;
}

export class RouteDraftDto {
  @ApiProperty({ format: 'uuid' }) routeId!: string;
  @ApiProperty({ enum: ['draft'] }) state!: string;
  @ApiProperty({ type: () => [MinimumStopDto] }) stops!: MinimumStopDto[];
  @ApiProperty({
    type: 'array',
    items: { type: 'object' },
    description: 'Always empty: a draft reveals no learner',
  })
  learners!: unknown[];
  @ApiProperty({ description: 'Always 0: a draft enrolls no rider' })
  ridersEnrolled!: number;
}

export class RouteVersionsMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty({ type: Number, nullable: true }) nextBeforeVersion!:
    number | null;
}

export class RouteVersionsResponseDto {
  @ApiProperty({
    type: () => [RoutePublicationDto],
    description: 'Newest first',
  })
  data!: RoutePublicationDto[];
  @ApiProperty({ type: () => RouteVersionsMetaDto })
  meta!: RouteVersionsMetaDto;
  @ApiProperty({
    type: () => RouteDraftDto,
    description: 'The current unpublished stops, minimum projection',
  })
  draft!: RouteDraftDto;
}

/** Concrete 2xx schemas for the route-version endpoints (colocated with their DTOs). */
export const RoutePublishResponse = () =>
  applyDecorators(
    ApiCreatedResponse({ type: RoutePublicationDto }),
    TransportConflictResponse('intent', 'concurrentWrite'),
    TransportUnavailableResponse(),
  );
export const RouteVersionsResponse = () =>
  applyDecorators(
    ApiOkResponse({ type: RouteVersionsResponseDto }),
    TransportUnavailableResponse(),
  );

// ============ TRIP SEATS AND VEHICLE RECORDS ============

export class TripAssignmentViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tripId!: string;
  @ApiProperty({ format: 'uuid' }) studentId!: string;
  @ApiProperty({ enum: ['assigned', 'ended', 'cancelled'] }) status!: string;
}

export class EndTripAssignmentResponseDto {
  @ApiProperty({ type: () => TripAssignmentViewDto })
  assignment!: TripAssignmentViewDto;
  @ApiProperty({
    description: 'True when this call ended the seat, false when it had ended',
  })
  ended!: boolean;
}

export class VehicleBlockerDto {
  @ApiProperty({
    enum: [
      'capacity_invalid',
      'policy_unconfigured',
      'capacity_stale',
      'evidence_missing',
      'evidence_expired',
    ],
  })
  code!: string;
  @ApiPropertyOptional({ description: 'The evidence kind that is not current' })
  kind?: string;
}

/** "records complete" / "records incomplete" - never a claim that a vehicle is safe or fit. */
export class VehicleRecordsResponseDto {
  @ApiProperty({ format: 'uuid' }) vehicleId!: string;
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

/** A scheduled trip row (organization and route-version ids are not exposed here). */
export class TransportTripDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) vehicle_id!: string;
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  route_id?: string | null;
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  driver_id?: string | null;
  @ApiProperty({ format: 'date-time', description: 'Date-only (@db.Date)' })
  trip_date!: string;
  @ApiPropertyOptional({ type: String, nullable: true }) departure_time?:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) arrival_time?:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) purpose?:
    string | null;
  @ApiProperty() status!: string;
  @ApiPropertyOptional({ type: 'integer', nullable: true }) passengers?:
    number | null;
  @ApiPropertyOptional({ type: String, nullable: true }) notes?: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
}

/** Result of POST /transport/assignments. */
export class AssignStudentResponseDto {
  @ApiPropertyOptional({
    type: () => TripAssignmentViewDto,
    description: 'Present for a trip seat (tripId given)',
  })
  assignment?: TripAssignmentViewDto;
  @ApiPropertyOptional({
    description: 'Trip seat only: true when the first result is returned again',
  })
  replayed?: boolean;
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Route assignment only: the created assignment id',
  })
  id?: string;
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Route assignment only: the created row (all fields below)',
  })
  tenant_id?: string;
  @ApiPropertyOptional({ format: 'uuid', description: 'Route assignment only' })
  student_id?: string;
  @ApiPropertyOptional({ format: 'uuid', description: 'Route assignment only' })
  route_id?: string;
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Route assignment only',
  })
  stop_id?: string | null;
  @ApiPropertyOptional({ format: 'uuid', description: 'Route assignment only' })
  academic_year_id?: string;
  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Route assignment only (@db.Date)',
  })
  start_date?: string;
  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Route assignment only (@db.Date)',
  })
  end_date?: string | null;
  @ApiPropertyOptional({ description: 'Route assignment only' })
  is_active?: boolean;
  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Route assignment only',
  })
  created_at?: string;
  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Route assignment only',
  })
  updated_at?: string;
}

publishEnforcedBounds(
  CreateFuelLogDto,
  CreateTripDto,
  EscalateIncidentDto,
  IncidentListQueryDto,
  ResolveHandoverDto,
  RouteVersionListQueryDto,
  UpdateTripDto,
);
