import { ApiProperty } from '@nestjs/swagger';
import {
  CACHEABLE_VIEW_KEYS,
  VIEW_PURGE_EVENTS,
} from '../university-exam-view-cache.helper';

/**
 * Response shapes of the university examination routes (INV-CONTRACT-023).
 * Periods, timetable slots, schedule versions, seat plans and seats, sitting
 * attendance, venue evidence and the cached-view manifest.
 * Classes named "Whole `model` row" mirror every column of that Prisma model
 * (the service returns the row Prisma creates or reads, without a select);
 * the per-controller `*.response-shape.spec.ts` proves each property set
 * against a row built from `backend/prisma/schema.prisma`.
 */

/** Whole `university_exam_periods` row. */
export class UniversityExamPeriodView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  semester_id!: string | null;
  @ApiProperty({ type: String })
  name!: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Date-only column, sent as the UTC-midnight instant',
    nullable: true,
  })
  start_date!: string | null;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Date-only column, sent as the UTC-midnight instant',
    nullable: true,
  })
  end_date!: string | null;
  @ApiProperty({ type: String })
  status!: string;
  @ApiProperty({ type: 'integer' })
  version!: number;
  @ApiProperty({ type: String, format: 'uuid' })
  period_key!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  window_opens_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  window_closes_at!: string | null;
  @ApiProperty({ type: Boolean })
  window_start_inclusive!: boolean;
  @ApiProperty({ type: Boolean })
  window_end_inclusive!: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  superseded_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: string;
}

/** Whole `university_exam_timetable` row. */
export class UniversityExamTimetableSlotView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  exam_period_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  course_offering_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  exam_venue_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  component_id!: string | null;
  @ApiProperty({ type: String })
  exam_mode!: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Date-only column, sent as the UTC-midnight instant',
    nullable: true,
  })
  exam_date!: string | null;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Time-of-day column, sent as an instant on 1970-01-01 UTC',
    nullable: true,
  })
  start_time!: string | null;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Time-of-day column, sent as an instant on 1970-01-01 UTC',
    nullable: true,
  })
  end_time!: string | null;
  @ApiProperty({ type: String, nullable: true })
  school_timezone!: string | null;
  @ApiProperty({ type: String, nullable: true })
  calendar_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  start_instant!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  end_instant!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_at!: string | null;
  @ApiProperty({ type: String, nullable: true })
  published_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: string;
}

/** Whole `university_exam_seat_plans` row. */
export class UniversityExamSeatPlanView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  timetable_id!: string;
  @ApiProperty({ type: 'integer' })
  plan_version!: number;
  @ApiProperty({ type: String })
  status!: string;
  @ApiProperty({ type: String })
  input_digest!: string;
  @ApiProperty({ type: 'integer' })
  capacity!: number;
  @ApiProperty({ type: 'integer' })
  invigilators_required!: number;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String })
  proposed_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  publish_intent_id!: string | null;
  @ApiProperty({ type: String, nullable: true })
  published_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_seat_plan_items` row. */
export class UniversityExamSeatPlanItemView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  plan_id!: string;
  @ApiProperty({ type: String })
  kind!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  registration_id!: string | null;
  @ApiProperty({ type: 'integer', nullable: true })
  seat_number!: number | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  staff_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_seat_reservations` row. */
export class UniversityExamSeatReservationView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  timetable_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  registration_id!: string;
  @ApiProperty({ type: 'integer' })
  seat_number!: number;
  @ApiProperty({ type: String })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_sitting_attendance` row. */
export class UniversityExamSittingAttendanceView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  timetable_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  registration_id!: string;
  @ApiProperty({ type: String })
  attendance_status!: string;
  @ApiProperty({ type: String })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_venue_evidence` row. */
export class UniversityExamVenueEvidenceView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  exam_venue_id!: string;
  @ApiProperty({ type: String })
  evidence_kind!: string;
  @ApiProperty({ type: String })
  evidence_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  valid_from!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  valid_until!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  withdrawn_at!: string | null;
  @ApiProperty({ type: String })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_view_cache_policies` row. */
export class UniversityExamViewCachePolicyView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String })
  view_key!: string;
  @ApiProperty({ type: 'integer' })
  policy_version!: number;
  @ApiProperty({ type: Boolean })
  cache_enabled!: boolean;
  @ApiProperty({ type: 'integer' })
  max_stale_seconds!: number;
  @ApiProperty({ type: 'integer' })
  max_exposure_seconds!: number;
  @ApiProperty({ type: String })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** `publishScheduleVersionTx` result and the `publishVersion` replay (university-exam-schedule-version.*). */
export class UniversityExamScheduleVersionView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: 'integer' })
  schedule_version!: number;
  @ApiProperty({ type: 'integer' })
  slot_count!: number;
  @ApiProperty({ type: Boolean })
  replayed!: boolean;
}

/** One planned item of a new proposal (`planSeatItems`): a seat or an invigilator. */
export class UniversityExamSeatPlanDraftItemView {
  @ApiProperty({ type: String, enum: ['seat', 'invigilator'] })
  kind!: 'seat' | 'invigilator';
  @ApiProperty({
    type: String,
    format: 'uuid',
    required: false,
    description: 'Seat items only',
  })
  registration_id?: string;
  @ApiProperty({
    type: 'integer',
    required: false,
    description: 'Seat items only',
  })
  seat_number?: number;
  @ApiProperty({
    type: String,
    format: 'uuid',
    required: false,
    description: 'Invigilator items only',
  })
  staff_id?: string;
}

/** `proposePlan`: the new plan row with its planned items, or the stored row on replay. */
export class UniversityExamSeatPlanProposalView extends UniversityExamSeatPlanView {
  @ApiProperty({
    type: [UniversityExamSeatPlanDraftItemView],
    required: false,
    description:
      'Present on the first proposal; a replay returns the stored plan row only',
  })
  items?: UniversityExamSeatPlanDraftItemView[];
}

/** `getPlan`: the plan row with its stored items. */
export class UniversityExamSeatPlanDetailView extends UniversityExamSeatPlanView {
  @ApiProperty({ type: [UniversityExamSeatPlanItemView] })
  items!: UniversityExamSeatPlanItemView[];
}

/** `publishPlan` / `publishSeatPlanTx`. */
export class UniversityExamSeatPlanPublicationView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: 'integer' })
  plan_version!: number;
  @ApiProperty({ type: String, enum: ['published'] })
  status!: 'published';
  @ApiProperty({
    type: 'integer',
    required: false,
    description: 'Present on the first publication; absent on a replay',
  })
  seat_count?: number;
  @ApiProperty({ type: Boolean })
  replayed!: boolean;
}

/** `listSeats`. */
export class UniversityExamSeatListView {
  @ApiProperty({ type: [UniversityExamSeatReservationView] })
  seats!: UniversityExamSeatReservationView[];
  @ApiProperty({ type: 'integer' })
  students_allocated!: number;
}

/** `withdrawEvidence`. */
export class UniversityExamVenueEvidenceWithdrawalView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: Boolean })
  withdrawn!: boolean;
}

/** One cacheable view of `buildViewManifest` (university-exam-view-cache.helper.ts). */
export class UniversityExamViewManifestEntryView {
  @ApiProperty({ type: String, enum: [...CACHEABLE_VIEW_KEYS] })
  view_key!: string;
  @ApiProperty({ type: String, enum: ['cached', 'connected_only'] })
  mode!: 'cached' | 'connected_only';
  @ApiProperty({
    type: String,
    enum: ['POLICY_ENABLED', 'NO_CACHE_POLICY', 'CACHE_DISABLED'],
  })
  reason!: string;
  @ApiProperty({ type: 'integer', nullable: true })
  policy_version!: number | null;
  @ApiProperty({ type: 'integer', nullable: true })
  max_stale_seconds!: number | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expires_at!: string | null;
}

/** `buildViewManifest` (university-exam-view-cache.helper.ts). */
export class UniversityExamViewManifestView {
  @ApiProperty({ type: String })
  principal_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, enum: ['tenant'] })
  school_scope!: 'tenant';
  @ApiProperty({ type: String, format: 'date-time' })
  issued_at!: string;
  @ApiProperty({ type: [UniversityExamViewManifestEntryView] })
  views!: UniversityExamViewManifestEntryView[];
  @ApiProperty({ type: [String] })
  connected_only!: string[];
  @ApiProperty({ type: String, isArray: true, enum: [...VIEW_PURGE_EVENTS] })
  purge_on!: string[];
  @ApiProperty({ type: String, enum: ['connected_path'] })
  uncached_first_load_offline!: 'connected_path';
}
