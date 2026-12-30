import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';

/** A stored JSON column: any JSON value, or null. */
const JSON_VALUE = {
  nullable: true,
  oneOf: [
    { type: 'object' },
    { type: 'array', items: {} },
    { type: 'string' },
    { type: 'number' },
    { type: 'boolean' },
  ],
};

const CAPTURE_CHANNELS = [
  'MANUAL',
  'QR',
  'CARD',
  'LOCATION',
  'BIOMETRIC',
] as const;
const DAY_STATES = [
  'NOT_SCHEDULED',
  'OBSERVED',
  'DISPUTED',
  'LEAVE',
  'TIME_EVIDENCE_UNRESOLVED',
] as const;

/** POST /staff/assessments/criteria: the published criteria version row. */
export class StaffWorkLeaveCriteriaVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty() state!: string;
  @ApiProperty() intent_id!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ ...JSON_VALUE, description: 'Job-related criteria' })
  criteria!: Prisma.JsonValue;
  @ApiProperty({ type: [String] }) permitted_sources!: string[];
  @ApiProperty({ format: 'uuid' }) published_by!: string;
  @ApiProperty() request_digest!: string;
}

export class StaffWorkLeaveAssessmentVersionDto {
  @ApiProperty() version!: number;
  @ApiProperty({ format: 'uuid' }) criteria_version_id!: string;
  @ApiProperty({ ...JSON_VALUE }) source_refs!: Prisma.JsonValue;
  @ApiProperty({ ...JSON_VALUE }) ratings!: Prisma.JsonValue;
  @ApiProperty() reasons!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  corrects_version_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: Date;
}

export class StaffWorkLeaveAssessmentReplySummaryDto {
  @ApiProperty() version!: number;
  @ApiProperty() kind!: string;
  @ApiProperty() body!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class StaffWorkLeaveAssessmentAppealSummaryDto {
  @ApiProperty() version!: number;
  @ApiProperty() state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/** GET /staff/assessments/:id: versions, responses and appeals. */
export class StaffWorkLeaveAssessmentViewResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty() current_version!: number;
  @ApiProperty({ type: [StaffWorkLeaveAssessmentVersionDto] })
  versions!: StaffWorkLeaveAssessmentVersionDto[];
  @ApiProperty({ type: [StaffWorkLeaveAssessmentReplySummaryDto] })
  responses!: StaffWorkLeaveAssessmentReplySummaryDto[];
  @ApiProperty({ type: [StaffWorkLeaveAssessmentAppealSummaryDto] })
  appeals!: StaffWorkLeaveAssessmentAppealSummaryDto[];
}

/** POST /staff/assessments/:id/responses: the stored response row. */
export class StaffWorkLeaveAssessmentReplyResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ format: 'uuid' }) assessment_id!: string;
  @ApiProperty() assessment_version!: number;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty() intent_id!: string;
  @ApiProperty() kind!: string;
  @ApiProperty() body!: string;
}

/** POST /staff/assessments/:id/appeals: the stored appeal row. */
export class StaffWorkLeaveAssessmentAppealResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ format: 'uuid' }) assessment_id!: string;
  @ApiProperty() assessment_version!: number;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty() grounds!: string;
  @ApiProperty() state!: string;
  @ApiProperty() intent_id!: string;
}

/** POST /staff/:id/employment-terms/:version/notice-acknowledgements. */
export class StaffWorkLeaveNoticeAcknowledgementResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty() intent_id!: string;
  @ApiProperty() kind!: string;
  @ApiProperty({ format: 'uuid' }) term_version_id!: string;
  @ApiProperty({ format: 'uuid' }) recorded_by!: string;
}

export class StaffWorkLeaveTermVersionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ format: 'date' }) effective_from!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  prior_version_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  corrects_version_id!: string | null;
  @ApiProperty() notice_requirement!: string;
}

/** GET /staff/:id/employment-terms. */
export class StaffWorkLeaveTermsPageResponseDto {
  @ApiProperty({ type: [StaffWorkLeaveTermVersionDto] })
  items!: StaffWorkLeaveTermVersionDto[];
}

/** POST /staff/schedules/:id/publish: the published schedule version. */
export class StaffWorkLeaveScheduleVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ format: 'date' }) effective_from!: string;
  @ApiProperty() state!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  prior_version_id!: string | null;
  @ApiProperty() notice_required!: boolean;
  @ApiProperty({ type: String, nullable: true }) notice_ref!: string | null;
  @ApiProperty({ enum: ['SCHEDULED'] }) record_kind!: 'SCHEDULED';
}

/** One time observation (manual, location, biometric; also nested in days). */
export class StaffWorkLeaveTimeObservationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty() source!: string;
  @ApiProperty() direction!: string;
  @ApiProperty({ format: 'date-time' }) observed_at!: string;
  @ApiProperty({ format: 'date' }) work_date!: string;
  @ApiProperty() uncertainty_seconds!: number;
  @ApiProperty() state!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  corrects_id!: string | null;
  @ApiProperty({ format: 'uuid' }) entered_by!: string;
  @ApiProperty({ type: String, nullable: true }) entry_reason!: string | null;
  @ApiProperty({ type: Number, nullable: true })
  device_skew_ms!: number | null;
  @ApiProperty({ format: 'date-time' }) recorded_at!: string;
  @ApiProperty({ enum: ['OBSERVED'] }) record_kind!: 'OBSERVED';
}

export class StaffWorkLeaveCaptureChannelDto {
  @ApiProperty({ enum: CAPTURE_CHANNELS })
  channel!: (typeof CAPTURE_CHANNELS)[number];
  @ApiProperty() enabled!: boolean;
  @ApiProperty({ type: String, nullable: true }) requires!: string | null;
}

/** GET /staff/capture-capabilities/:organizationId (default off). */
export class StaffWorkLeaveCaptureCapabilitiesResponseDto {
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: [StaffWorkLeaveCaptureChannelDto] })
  channels!: StaffWorkLeaveCaptureChannelDto[];
}

export class StaffWorkLeaveDayDto {
  @ApiProperty({ format: 'date' }) date!: string;
  @ApiProperty() scheduled!: boolean;
  @ApiProperty({ enum: DAY_STATES }) state!: (typeof DAY_STATES)[number];
  @ApiProperty({ type: [StaffWorkLeaveTimeObservationResponseDto] })
  observations!: StaffWorkLeaveTimeObservationResponseDto[];
}

/** GET /staff/time-observations/days. */
export class StaffWorkLeaveDaysResponseDto {
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty({ type: [StaffWorkLeaveDayDto] }) days!: StaffWorkLeaveDayDto[];
}

export class StaffWorkLeaveTimesheetEntryDto {
  @ApiProperty({ format: 'date' }) work_date!: string;
  @ApiProperty() minutes!: number;
  @ApiProperty() entry_state!: string;
  @ApiProperty({ type: [String] }) observation_ids!: string[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  leave_request_id!: string | null;
}

/**
 * POST /staff/timesheets: the prepared timesheet; a replayed intent returns
 * only id and current_version of the existing sheet.
 */
export class StaffWorkLeaveTimesheetPreparedResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() current_version!: number;
  @ApiPropertyOptional({ description: 'Absent on an idempotent replay' })
  state?: string;
  @ApiPropertyOptional({
    type: [StaffWorkLeaveTimesheetEntryDto],
    description: 'Absent on an idempotent replay',
  })
  entries?: StaffWorkLeaveTimesheetEntryDto[];
}
