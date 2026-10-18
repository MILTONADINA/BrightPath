/**
 * Response contract of the staff work, time and leave operations (feature 43,
 * BPA-WORK-AND-LEAVE) as the OpenAPI document publishes it, so the generated
 * TypeScript and Dart clients can type every result and discriminate every
 * refusal by its stable `code`.
 *
 * These classes only describe what the helpers already return; the
 * `OP_RESPONSES` table maps each route (as written in `Op(...)`) to its success
 * type, and `ERROR_RESPONSES` is the error contract of the spec (400, 401, 403,
 * 404, 409, 422, 429, plus 503 while the admission authority is unavailable).
 * The success body travels inside the platform envelope; its `data` is the
 * type named here.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Type } from '@nestjs/common';

const DAY = { type: String, format: 'date', example: '2026-03-02' } as const;
const INSTANT = { type: String, format: 'date-time' } as const;

// ───────────────────────────────── errors ─────────────────────────────────

/** Why a request was refused: clients discriminate on `code`, never on the status. */
export class WlErrorBodyDto {
  @ApiProperty({
    description: 'Stable DOMAIN.CATEGORY.SPECIFIC refusal code',
    example: 'EMPLOYMENT.TERMS.STALE_BASE',
  })
  code!: string;

  @ApiProperty({ description: 'Plain-language reason; never a raw error' })
  message!: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description: 'Safe, structured facts such as the versions in conflict',
  })
  details?: Record<string, unknown>;
}

export class WlErrorMetaDto {
  @ApiProperty(INSTANT) timestamp!: string;
  @ApiProperty() path!: string;
  @ApiProperty() method!: string;
}

/** The platform error envelope every refusal of these operations uses. */
export class WlErrorEnvelopeDto {
  @ApiProperty({ example: false }) success!: false;
  @ApiProperty({ nullable: true, type: Object, example: null })
  data!: null;
  @ApiProperty({ type: WlErrorBodyDto }) error!: WlErrorBodyDto;
  @ApiProperty({ type: WlErrorMetaDto }) meta!: WlErrorMetaDto;
}

// ─────────────────────────── employment terms ───────────────────────────

export class TermVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty({ minimum: 1 }) version!: number;
  @ApiProperty(DAY) effective_from!: string;
  @ApiPropertyOptional({ ...DAY, nullable: true }) effective_to?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) schedule_ref?:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) location_ref?:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) compensation_ref?:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) benefits_ref?:
    string | null;
  @ApiProperty() reason!: string;
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  prior_version_id?: string | null;
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  corrects_version_id?: string | null;
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  superseded_by_id?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) notice_ref?:
    string | null;
  @ApiProperty(INSTANT) created_at!: string;
  @ApiPropertyOptional({
    description: 'True when this is the committed result of an earlier retry',
  })
  replayed?: boolean;
}

export class TermVersionPageResponseDto {
  @ApiProperty({ type: [TermVersionResponseDto] })
  data!: TermVersionResponseDto[];
  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'Pass as after_version for the next (older) page; null at the end',
  })
  next_after_version!: number | null;
}

export class NoticeAckResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) term_version_id!: string;
  @ApiProperty({ enum: ['NOTICE', 'ACCEPTANCE'] }) kind!: string;
  @ApiPropertyOptional() replayed?: boolean;
}

// ───────────────────────── schedules, capture, time ─────────────────────────

export class ScheduleVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty({ minimum: 1 }) version!: number;
  @ApiProperty({ enum: ['DRAFT', 'PUBLISHED'] }) status!: string;
  @ApiProperty(DAY) effective_from!: string;
  @ApiPropertyOptional({ ...DAY, nullable: true }) effective_to?: string | null;
  @ApiProperty({
    type: 'array',
    items: { type: 'object', additionalProperties: true },
    description: 'Planned shifts only: weekday, starts_at, ends_at',
  })
  shifts!: unknown[];
  @ApiPropertyOptional({ type: String, nullable: true }) notice_ref?:
    string | null;
  @ApiPropertyOptional({ ...INSTANT, nullable: true })
  published_at?: string | null;
  @ApiPropertyOptional() replayed?: boolean;
}

export class CaptureCapabilityResponseDto {
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ enum: ['MANUAL', 'QR', 'CARD', 'LOCATION', 'BIOMETRIC'] })
  channel!: string;
  @ApiProperty() enabled!: boolean;
  @ApiPropertyOptional({ type: String, nullable: true })
  impact_assessment_id?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  accessible_alternative_id?: string | null;
}

export class TimeObservationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty({ enum: ['MANUAL', 'QR', 'CARD', 'LOCATION', 'BIOMETRIC'] })
  source!: string;
  @ApiProperty(INSTANT) observed_at!: string;
  @ApiProperty({ description: 'Whole seconds of time uncertainty' })
  uncertainty_seconds!: number;
  @ApiProperty({ enum: ['ACCEPTED', 'DISPUTED', 'GAP'] }) state!: string;
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  corrects_id?: string | null;
  @ApiProperty({ format: 'uuid' }) entered_by!: string;
  @ApiPropertyOptional() replayed?: boolean;
}

// ─────────────────────────────── timesheets ───────────────────────────────

export class TimesheetResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty(DAY) period_start!: string;
  @ApiProperty(DAY) period_end!: string;
  @ApiProperty({ minimum: 1 }) version!: number;
  @ApiProperty({ enum: ['DRAFT', 'CORRECTED', 'APPROVED'] }) state!: string;
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'disputed_entries, leave_overlap, unresolved_days',
  })
  flags!: Record<string, unknown>;
  @ApiProperty({
    type: 'array',
    items: { type: 'object', additionalProperties: true },
    description: 'One entry per day: status, proposed and approved minutes',
  })
  entries!: unknown[];
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  approved_by?: string | null;
  @ApiPropertyOptional({ ...INSTANT, nullable: true })
  approved_at?: string | null;
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  prior_version_id?: string | null;
  @ApiPropertyOptional() replayed?: boolean;
}

export class TimesheetDetailResponseDto extends TimesheetResponseDto {
  @ApiProperty({
    type: [TimeObservationResponseDto],
    description: 'The original observations behind the current version',
  })
  observations!: TimeObservationResponseDto[];
}

// ──────────────────────────────── performance ────────────────────────────────

export class VersionedRecordResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ minimum: 1 }) version!: number;
  @ApiPropertyOptional() replayed?: boolean;
}

export class AssessmentEvidenceDto {
  @ApiProperty() kind!: string;
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ minimum: 1 }) version!: number;
  @ApiProperty({
    description:
      'True only when the server found this exact record in the employee scope; false when the id and version are what the assessor asserted',
  })
  verified!: boolean;
}

export class AssessmentRecordedResponseDto {
  @ApiProperty({ format: 'uuid' }) assessment_id!: string;
  @ApiProperty({ minimum: 1 }) version!: number;
  @ApiPropertyOptional() criteria_version?: number;
  @ApiPropertyOptional({ type: [AssessmentEvidenceDto] })
  source_versions?: AssessmentEvidenceDto[];
  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description: 'Always null for pay, promotion, discipline and termination',
  })
  effects?: Record<string, null>;
  @ApiPropertyOptional() replayed?: boolean;
}

export class AssessmentReplyDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() assessment_version!: number;
  @ApiProperty({ enum: ['RESPONSE', 'ACCOMMODATION', 'APPEAL'] })
  kind!: string;
  @ApiProperty() body!: string;
  @ApiProperty(INSTANT) created_at!: string;
}

export class AssessmentViewResponseDto {
  @ApiProperty({ format: 'uuid' }) assessment_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: ['PERFORMANCE_REVIEW', 'DEVELOPMENT'] })
  purpose!: string;
  @ApiProperty({ type: [AssessmentEvidenceDto] })
  evidence!: AssessmentEvidenceDto[];
  @ApiProperty() criteria_version!: number;
  @ApiProperty() reasons!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  ratings!: Record<string, number | string>;
  @ApiProperty() can_respond!: boolean;
  @ApiProperty() can_appeal!: boolean;
  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description: 'Only the assessor sees the conflict check',
  })
  conflict_check?: Record<string, unknown>;
  @ApiProperty({ type: [AssessmentReplyDto] }) responses!: AssessmentReplyDto[];
}

export class AssessmentReplyRecordedDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: ['RESPONSE', 'ACCOMMODATION', 'APPEAL'] })
  kind!: string;
  @ApiPropertyOptional() assessment_version?: number;
  @ApiPropertyOptional() replayed?: boolean;
}

// ──────────────────────────────── payroll input ────────────────────────────────

export class PayrollTimeInputResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: ['TIMESHEET', 'LEAVE'] }) source_kind!: string;
  @ApiPropertyOptional({ format: 'uuid' }) source_id?: string;
  @ApiPropertyOptional({ enum: ['MINUTES', 'DAYS'] }) unit?: string;
  @ApiPropertyOptional({
    description: 'Exact two-place decimal of the approved quantity',
    example: '10560.00',
  })
  quantity?: string;
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  adjusts_id?: string | null;
  @ApiPropertyOptional() replayed?: boolean;
}

// ───────────────────────────────────── leave ─────────────────────────────────────

export class LeaveStaffRefDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiPropertyOptional({ type: String, nullable: true }) staff_number?:
    string | null;
  @ApiPropertyOptional({
    type: 'object',
    nullable: true,
    additionalProperties: true,
  })
  profiles?: { full_name: string | null } | null;
}

/**
 * A leave request as its READER may see it: category and dates for an ordinary
 * manager, the whole request for the requester and the designated decider.
 * The reason, rejection reason, handover notes and the designated decider are
 * present only for those two readers; internal bookkeeping never is.
 */
export class LeaveRequestResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiPropertyOptional({ format: 'uuid' }) staff_id?: string;
  @ApiPropertyOptional({ type: LeaveStaffRefDto, nullable: true })
  staff?: LeaveStaffRefDto | null;
  @ApiPropertyOptional(INSTANT) created_at?: string;
  @ApiPropertyOptional() leave_type?: string;
  @ApiPropertyOptional({ type: String, nullable: true }) reason_category?:
    string | null;
  @ApiPropertyOptional(DAY) start_date?: string;
  @ApiPropertyOptional(DAY) end_date?: string;
  @ApiProperty({
    enum: [
      'pending',
      'approved',
      'partially_approved',
      'rejected',
      'cancelled',
    ],
  })
  status!: string;
  @ApiPropertyOptional({ example: '3.00' }) requested_days?: string;
  @ApiPropertyOptional({ type: String, nullable: true, example: '2.00' })
  decided_days?: string | null;
  @ApiPropertyOptional() version?: number;
  @ApiPropertyOptional({ description: 'Requester and designated decider only' })
  reason?: string;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Requester and designated decider only',
  })
  rejection_reason?: string | null;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Requester and designated decider only',
  })
  handover_notes?: string | null;
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Requester and designated decider only',
  })
  designated_decider_user_id?: string | null;
}

export class LeavePageMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty({ maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Pass as `after` for the next page',
  })
  nextCursor!: string | null;
}

export class LeaveRequestPageResponseDto {
  @ApiProperty({ type: [LeaveRequestResponseDto] })
  data!: LeaveRequestResponseDto[];
  @ApiProperty({ type: LeavePageMetaDto }) meta!: LeavePageMetaDto;
}

export class LeaveBalanceResponseDto {
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty() leave_type!: string;
  @ApiProperty({ example: '21.00' }) total_days!: string;
  @ApiProperty({ example: '3.00' }) used_days!: string;
  @ApiProperty({ example: '18.00', description: 'The exact SUM of the ledger' })
  remaining_days!: string;
  @ApiProperty({
    description:
      'False when only a legacy opening supplied it (not confirmed by policy)',
  })
  policy_confirmed!: boolean;
}

export class LeaveEvidenceItemDto {
  @ApiProperty({
    enum: [
      'HEALTH',
      'PREGNANCY',
      'DISABILITY',
      'FAMILY',
      'BEREAVEMENT',
      'OTHER',
    ],
  })
  category!: string;
  @ApiProperty({ description: 'A typed reference, never a URL' })
  evidence_ref!: string;
  @ApiProperty(INSTANT) created_at!: string;
}

export class LeaveEvidenceResponseDto {
  @ApiProperty({ format: 'uuid' }) leave_request_id!: string;
  @ApiProperty({ type: [LeaveEvidenceItemDto] })
  evidence!: LeaveEvidenceItemDto[];
}

export class LedgerEntryResponseDto {
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty() leave_type!: string;
  @ApiProperty({ enum: ['ACCRUAL', 'ADJUSTMENT', 'EXPIRY'] })
  entry_type!: string;
  @ApiProperty({ example: '2.00' }) days!: string;
  @ApiPropertyOptional() replayed?: boolean;
}

export class EmergencyRecordResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiPropertyOptional() replayed?: boolean;
}

export class EmergencyReconciledResponseDto {
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) request_id!:
    string | null;
  @ApiPropertyOptional() replayed?: boolean;
}

// ────────────────────────────── route to response map ──────────────────────────────

export interface OpResponse {
  type: Type<unknown>;
  isArray?: boolean;
}

/** Success type of every route, keyed by the `Op(...)` route string. */
export const OP_RESPONSES: Record<string, OpResponse> = {
  'POST staff/:id/employment-terms': { type: TermVersionResponseDto },
  'GET staff/:id/employment-terms': { type: TermVersionPageResponseDto },
  'POST staff/:id/employment-terms/:version/notice-acknowledgements': {
    type: NoticeAckResponseDto,
  },
  'POST staff/schedules': { type: ScheduleVersionResponseDto },
  'POST staff/schedules/:id/publish': { type: ScheduleVersionResponseDto },
  'POST staff/time-observations/manual': { type: TimeObservationResponseDto },
  'PUT staff/capture-capabilities/:channel': {
    type: CaptureCapabilityResponseDto,
  },
  'POST staff/assessments/criteria': { type: VersionedRecordResponseDto },
  'POST staff/assessments': { type: AssessmentRecordedResponseDto },
  'GET staff/assessments/:id': { type: AssessmentViewResponseDto },
  'POST staff/assessments/:id/responses': { type: AssessmentReplyRecordedDto },
  'POST staff/assessments/:id/appeals': { type: AssessmentReplyRecordedDto },
  'POST payroll/time-inputs': { type: PayrollTimeInputResponseDto },
  'POST timesheets': { type: TimesheetResponseDto },
  'GET timesheets/:id': { type: TimesheetDetailResponseDto },
  'POST timesheets/:id/approve': { type: TimesheetResponseDto },
  'POST timesheets/:id/corrections': { type: TimesheetResponseDto },
  'POST requests': { type: LeaveRequestResponseDto },
  'GET requests': { type: LeaveRequestPageResponseDto },
  'GET requests/staff/:staffId': { type: LeaveRequestPageResponseDto },
  'POST requests/:id/decisions': { type: LeaveRequestResponseDto },
  'POST requests/:id/approve': { type: LeaveRequestResponseDto },
  'POST requests/:id/reject': { type: LeaveRequestResponseDto },
  'POST requests/:id/deny': { type: LeaveRequestResponseDto },
  'POST requests/:id/cancel': { type: LeaveRequestResponseDto },
  'GET balance/:staffId': { type: LeaveBalanceResponseDto, isArray: true },
  'GET requests/:id/evidence': { type: LeaveEvidenceResponseDto },
  'POST policies': { type: VersionedRecordResponseDto },
  'POST balance/:staffId/entries': { type: LedgerEntryResponseDto },
  'POST emergency-records': { type: EmergencyRecordResponseDto },
  'POST emergency-records/:id/reconcile': {
    type: EmergencyReconciledResponseDto,
  },
};

/** Routes without a role set where a same-leaf manager can still be refused (403). */
export const FORBIDS_WITHOUT_ROLES = new Set(['POST requests/:id/cancel']);

/** The refusals a client must be ready for, by status (the spec's error contract). */
export const ERROR_RESPONSES: Record<number, string> = {
  400: 'Invalid body, parameter or query, or a field the contract does not have (e.g. attachment_url, supporting_document_url, location, biometric)',
  401: 'Not authenticated',
  403: 'The role or a separation-of-duties rule refuses this actor (own timesheet, own leave request, own terms or balance, a request assigned to another decider)',
  404: 'Not found: byte-identical for a missing record, another tenant, another leaf, a caller with no authority there, and a family the tenant has not admitted',
  409: 'Conflict: stale base version, double decision, insufficient balance, or an intent id reused for a different request',
  422: 'The request cannot be accepted as asked: unapproved source, conflicting versions, invalid quantity, missing criteria, review required',
  429: 'Rate limited (Retry-After)',
  503: 'The release authority is unavailable; retry (RELEASE.AUTHORITY.UNAVAILABLE)',
};
