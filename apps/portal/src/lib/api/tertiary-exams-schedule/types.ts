/**
 * Wire types for the feature 87 staff scheduling screens. They mirror the
 * backend DTOs and Prisma rows in backend/src/university (the backend stays
 * the source of truth; regenerate from OpenAPI when the projection lands).
 * Nullable columns are typed `| null`.
 */

export const VENUE_EVIDENCE_KINDS = [
  'accessibility',
  'safety_inspection',
  'power',
  'equipment',
] as const;
export type VenueEvidenceKind = (typeof VENUE_EVIDENCE_KINDS)[number];

export const INVIGILATOR_STATES = [
  'offered',
  'assigned',
  'confirmed',
  'declined',
  'replaced',
  'cancelled',
] as const;
export type InvigilatorState = (typeof INVIGILATOR_STATES)[number];

export const INVIGILATOR_TRANSITION_TARGETS = [
  'assigned',
  'confirmed',
  'declined',
  'cancelled',
] as const;
export type InvigilatorTransitionTarget =
  (typeof INVIGILATOR_TRANSITION_TARGETS)[number];

export const ACCOMMODATION_ADJUSTMENTS = [
  'extra_time',
  'accessible_room',
  'scribe',
] as const;
export type AccommodationAdjustment = (typeof ACCOMMODATION_ADJUSTMENTS)[number];

export const ELIGIBILITY_RULE_REFS = [
  'attendance_decision',
  'prerequisite_decision',
  'attempt_decision',
  'accommodation_decision',
  'administrative_decision',
] as const;
export type EligibilityRuleRef = (typeof ELIGIBILITY_RULE_REFS)[number];

export const RESTRICTION_SCOPE = 'exam_sitting_only';

export interface ExamPeriodRow {
  id: string;
  name: string;
  status: string | null;
  start_date: string | null;
  end_date: string | null;
}

export interface ExamComponentRow {
  id: string;
  exam_period_id: string;
  course_offering_id: string;
  component_key: string;
  name: string;
  version: number;
}

export interface TimetableSlotRow {
  id: string;
  exam_period_id: string | null;
  course_offering_id: string | null;
  exam_venue_id: string | null;
  component_id: string | null;
  exam_mode: string;
  exam_date: string | null;
  start_time: string | null;
  end_time: string | null;
  school_timezone: string | null;
  start_instant: string | null;
  end_instant: string | null;
  published_at: string | null;
}

export interface ScheduleVersionResult {
  id: string;
  schedule_version: number;
  slot_count: number;
  replayed?: boolean;
}

export interface VenueEvidenceRow {
  id: string;
  evidence_kind: string;
  evidence_ref: string;
  valid_from: string;
  valid_until: string;
  withdrawn_at: string | null;
}

export interface ExamVenueRow {
  id: string;
  venue_name: string;
  capacity: number | null;
  location: string | null;
  is_active: boolean;
  /**
   * Present only when the backend exposes a venue evidence read. Today no such
   * read exists, so this is undefined and every venue is shown unschedulable.
   */
  evidence?: VenueEvidenceRow[];
}

export interface SeatReservationRow {
  id: string;
  registration_id: string;
  seat_number: number;
  created_at: string;
}

export interface SeatListResult {
  seats: SeatReservationRow[];
  students_allocated: number;
}

export interface SeatPlanRow {
  id: string;
  timetable_id: string;
  plan_version: number;
  status: string;
  capacity: number;
  invigilators_required: number;
  proposed_by: string;
  published_by: string | null;
  published_at: string | null;
  created_at: string;
}

export interface SeatPlanItemRow {
  id: string;
  kind: string;
  registration_id: string | null;
  seat_number: number | null;
  staff_id: string | null;
}

export interface SeatPlanDetail extends SeatPlanRow {
  items: SeatPlanItemRow[];
}

export interface InvigilatorRow {
  id: string;
  tertiary_exam_timetable_id: string | null;
  staff_id: string | null;
  exam_venue_id: string | null;
  staff_name: string | null;
  venue_name: string | null;
  lifecycle_status: string;
  lifecycle_version: number;
  created_at: string;
  updated_at: string;
}

export interface AccommodationProjectionRow {
  registration_id: string;
  seat_number: number;
  status: string;
  operational_adjustments: string[];
  decision_version: number | null;
}

export interface ExamRegistrationRow {
  id: string;
  exam_period_id: string | null;
  student_id: string | null;
  status: string | null;
  created_at: string | null;
}

export interface EligibilityRestriction {
  id: string;
  restriction_scope: string;
  restriction_status: string;
  notice_text: string;
}

export interface EligibilityOutcome {
  eligibility: 'eligible' | 'restricted';
  policy_version: number;
  referenced_decisions: string[];
  restrictions: EligibilityRestriction[];
}
