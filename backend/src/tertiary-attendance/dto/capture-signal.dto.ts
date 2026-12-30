import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsUUID, Matches } from 'class-validator';
import {
  CAPTURE_METHODS,
  type CaptureMethod,
} from '../tertiary-attendance-method-gate.helper';
import {
  DECISION_STATES,
  type DecisionState,
} from '../tertiary-attendance-signal-decision.helper';

/** Client operation identity: same shape as the Idempotency-Key header. */
export const TERTIARY_ATTENDANCE_INTENT_ID = /^[A-Za-z0-9_-]{8,128}$/;

export const TERTIARY_ATTENDANCE_SIGNAL_OUTCOMES = [
  'ACCEPTED_AS_EVIDENCE',
  'REJECTED',
  'QUARANTINED',
] as const;
export type TertiaryAttendanceSignalOutcome =
  (typeof TERTIARY_ATTENDANCE_SIGNAL_OUTCOMES)[number];

/**
 * FR-006 / FR-010 / US-85.5: a capture signal is evidence only. It never names a
 * decision state, and it carries no receipt time (the server sets that).
 */
export class TertiaryAttendanceCaptureSignalDto {
  @ApiProperty({
    format: 'uuid',
    description: 'ADR-006 leaf school of the session',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    enum: CAPTURE_METHODS,
    description:
      'Capture method. Manual is the only baseline; QR, NFC and biometric are separate operations and are denied while unapproved.',
  })
  @IsIn(CAPTURE_METHODS)
  method!: CaptureMethod;

  @ApiProperty({
    format: 'uuid',
    description: 'Learner the signal claims to be about',
  })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({
    format: 'date-time',
    description:
      'Device-claimed capture instant. Retained as non-authoritative provenance; never used as receipt time.',
  })
  @IsISO8601({ strict: true })
  captured_at!: string;

  @ApiProperty({
    description:
      'Client operation identity, bound with the Idempotency-Key header',
    pattern: TERTIARY_ATTENDANCE_INTENT_ID.source,
  })
  @Matches(TERTIARY_ATTENDANCE_INTENT_ID)
  intent_id!: string;
}

/** FR-007: canonical instant, school-local value, timezone, calendar version and provenance. */
export class TertiaryAttendanceCaptureTimeDto {
  @ApiProperty({
    format: 'date-time',
    description: 'Device-claimed instant (UTC)',
  })
  captured_at_utc!: string;

  @ApiProperty({
    format: 'date-time',
    description: 'Authoritative server receipt instant (UTC)',
  })
  received_at_utc!: string;

  @ApiProperty({
    format: 'date',
    description: 'School-local calendar date of the capture',
  })
  local_date!: string;

  @ApiProperty({
    example: '08:05:00',
    description: 'School-local wall time of the capture',
  })
  local_time!: string;

  @ApiProperty({
    example: 'Africa/Nairobi',
    description: 'IANA timezone of the session',
  })
  timezone!: string;

  @ApiProperty({
    description: 'Calendar version the session was published against',
  })
  calendar_version!: string;

  @ApiProperty({ enum: CAPTURE_METHODS })
  capture_source!: CaptureMethod;

  @ApiProperty({
    enum: [false],
    description: 'Capture time is never authoritative',
  })
  capture_authoritative!: false;

  @ApiProperty({
    enum: [true],
    description: 'Receipt time is the authoritative instant',
  })
  receipt_authoritative!: true;
}

export class TertiaryAttendanceCaptureSignalResultDto {
  @ApiProperty({ format: 'uuid' })
  signal_id!: string;

  @ApiProperty({ format: 'uuid' })
  session_id!: string;

  @ApiProperty({ format: 'uuid' })
  learner_id!: string;

  @ApiProperty({ enum: CAPTURE_METHODS })
  method!: CaptureMethod;

  @ApiProperty({ enum: TERTIARY_ATTENDANCE_SIGNAL_OUTCOMES })
  outcome!: TertiaryAttendanceSignalOutcome;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Plain reason class when not accepted',
  })
  rejection_reason!: string | null;

  @ApiProperty({
    enum: [false],
    description: 'A signal never writes the attendance decision',
  })
  decision_written!: false;

  @ApiProperty({
    enum: DECISION_STATES,
    nullable: true,
    description:
      'Learner decision after intake (unchanged by the signal); null when off-roster',
  })
  learner_decision!: DecisionState | null;

  @ApiProperty({ type: TertiaryAttendanceCaptureTimeDto })
  capture_time!: TertiaryAttendanceCaptureTimeDto;
}
