import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Response shapes for BPB-ALUMNI-EVENT-MODEL (events, reservations, check-ins, operations). */

/** One alumni_event_versions row as stored (every scalar column). */
export class AlumniEventModelVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) event_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() title!: string;
  @ApiProperty() event_type!: string;
  @ApiProperty({ type: String, nullable: true }) description!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'School-local start (YYYY-MM-DDTHH:mm)',
  })
  local_start!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'School-local end (YYYY-MM-DDTHH:mm)',
  })
  local_end!: string | null;
  @ApiProperty({ type: String, nullable: true }) timezone!: string | null;
  @ApiProperty({ type: String, nullable: true }) timezone_calendar_version!:
    string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  start_utc!: Date | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  end_utc!: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  location_ref_id!: string | null;
  @ApiProperty() audience_rule_version!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  policy_version_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  fee_obligation_ref!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  provider_session_ref!: string | null;
  @ApiProperty({ description: 'DRAFT, PUBLISHED or SUPERSEDED' })
  state!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() request_digest!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  publish_intent_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) publish_digest!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) created_by!:
    string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_at!: Date | null;
}

export class AlumniEventModelViewResponseDto {
  @ApiProperty({ format: 'uuid' }) event_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Event model state (DRAFT or PUBLISHED)',
  })
  state!: string | null;
  @ApiProperty({ type: Number, nullable: true }) current_version!:
    number | null;
  @ApiProperty({ type: Number, nullable: true }) published_version!:
    number | null;
  @ApiProperty({ type: AlumniEventModelVersionResponseDto, nullable: true })
  version!: AlumniEventModelVersionResponseDto | null;
}

export class AlumniEventModelListItemResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) model_state!: string | null;
  @ApiProperty({ type: Number, nullable: true }) current_version!:
    number | null;
  @ApiProperty({ type: Number, nullable: true }) published_version!:
    number | null;
  @ApiProperty() event_name!: string;
  @ApiProperty({
    type: String,
    format: 'date',
    description: 'School-local event date',
  })
  event_date!: Date;
}

export class AlumniEventModelPageResponseDto {
  @ApiProperty({ type: [AlumniEventModelListItemResponseDto] })
  items!: AlumniEventModelListItemResponseDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) next_cursor!:
    string | null;
}

export class AlumniEventModelCheckInResponseDto {
  @ApiProperty({ format: 'uuid' }) check_in_id!: string;
  @ApiProperty({ format: 'uuid' }) event_id!: string;
  @ApiProperty() event_version!: number;
  @ApiProperty({ format: 'uuid' }) reservation_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) guest_id!:
    string | null;
  @ApiProperty() kind!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) corrects_id!:
    string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) actor_id!:
    string | null;
  @ApiProperty({ type: String, nullable: true }) device_ref!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) occurred_at!: Date;
  @ApiProperty() occurred_local!: string;
}

/** One alumni_event_attendance_decisions row as stored (every scalar column). */
export class AlumniEventModelAttendanceDecisionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) event_id!: string;
  @ApiProperty() event_version!: number;
  @ApiProperty({ format: 'uuid' }) reservation_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) guest_id!:
    string | null;
  @ApiProperty({ format: 'uuid' }) participant_key!: string;
  @ApiProperty({ enum: ['ATTENDED', 'NO_SHOW'] }) decision!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  evidence_check_in_id!: string | null;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) decided_by!:
    string | null;
  @ApiProperty({ type: String, format: 'date-time' }) decided_at!: Date;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/** FR-011: the operational adjustment only, never the protected basis. */
export class AlumniEventModelAccommodationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) reservation_id!: string;
  @ApiProperty() operational_adjustment!: string;
}

export class AlumniEventModelOperationsItemResponseDto {
  @ApiProperty({ format: 'uuid' }) reservation_id!: string;
  @ApiProperty() state!: string;
  @ApiProperty() event_version!: number;
  @ApiProperty() guest_count!: number;
  @ApiProperty({ type: [AlumniEventModelAccommodationResponseDto] })
  accommodations!: AlumniEventModelAccommodationResponseDto[];
  @ApiPropertyOptional({
    enum: ['CLEARED', 'NOT_CLEARED', 'UNKNOWN', 'NOT_APPLICABLE'],
    description: 'Present only when the caller holds alumni.event.fee.read',
  })
  fee_clearance?: 'CLEARED' | 'NOT_CLEARED' | 'UNKNOWN' | 'NOT_APPLICABLE';
}

export class AlumniEventModelOperationsViewResponseDto {
  @ApiProperty({ type: [AlumniEventModelOperationsItemResponseDto] })
  items!: AlumniEventModelOperationsItemResponseDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) next_cursor!:
    string | null;
  @ApiProperty({ type: Number, nullable: true }) capacity!: number | null;
  @ApiProperty() consumed_units!: number;
  @ApiProperty() over_capacity!: boolean;
}

export class AlumniEventModelTransitionResponseDto {
  @ApiProperty({ format: 'uuid' }) transition_id!: string;
  @ApiProperty({ format: 'uuid' }) receipt_id!: string;
  @ApiProperty({ format: 'uuid' }) reservation_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) guest_id!:
    string | null;
  @ApiProperty({ type: String, nullable: true }) from_state!: string | null;
  @ApiProperty() to_state!: string;
  @ApiProperty() kind!: string;
  @ApiProperty() event_version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) occurred_at!: Date;
  @ApiProperty() occurred_local!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
}

export class AlumniEventModelTransitionListResponseDto {
  @ApiProperty({ type: [AlumniEventModelTransitionResponseDto] })
  items!: AlumniEventModelTransitionResponseDto[];
}

export class AlumniEventModelGuestResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() display_name!: string;
  @ApiProperty() state!: string;
}

export class AlumniEventModelReservationResponseDto {
  @ApiProperty({ format: 'uuid' }) reservation_id!: string;
  @ApiProperty({ format: 'uuid' }) receipt_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() state!: string;
  @ApiProperty({ format: 'uuid' }) event_id!: string;
  @ApiProperty() event_version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) received_at_utc!: Date;
  @ApiProperty() received_local!: string;
  @ApiProperty() timezone_calendar_version!: string;
  @ApiProperty() source!: string;
  @ApiProperty({ type: [String], format: 'uuid' }) guest_ids!: string[];
  @ApiProperty({ format: 'uuid' }) alumni_id!: string;
  @ApiProperty({ type: [AlumniEventModelGuestResponseDto] })
  guests!: AlumniEventModelGuestResponseDto[];
}

export class AlumniEventModelReservationPageResponseDto {
  @ApiProperty({ type: [AlumniEventModelReservationResponseDto] })
  items!: AlumniEventModelReservationResponseDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) next_cursor!:
    string | null;
}

export class AlumniEventModelPolicyVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) policy_version_id!: string;
  @ApiProperty({ format: 'uuid' }) policy_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() capacity!: number;
  @ApiProperty({ type: String, format: 'date-time' }) window_start!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) window_end!: Date;
  @ApiProperty() waitlist_enabled!: boolean;
  @ApiProperty() hold_minutes!: number;
}
