/**
 * Feature 87 tertiary examination: wire types for the staff portal screens
 * (US-87.1 modes, US-87.2 periods, US-87.3 registrations, US-87.7 slips).
 *
 * Shapes mirror the backend Prisma rows returned by the university exam
 * controllers (backend/src/university/university-exam-*.controller.ts) and the
 * DTOs in backend/src/university/dto/. The backend is authoritative; these are
 * a hand-written projection until the generated client covers the routes.
 */

/** Mirrors EXAM_MODES in backend/src/university/university-exam-mode.helper.ts. */
export const EXAM_MODES = [
  "written",
  "practical",
  "oral",
  "competency",
  "external",
  "digital",
  "take_home",
] as const;
export type ExamMode = (typeof EXAM_MODES)[number];

export type ExamModeActivationStatus = "approved" | "withdrawn";

/** One row of university_exam_mode_activations (append-only history). */
export interface ExamModeActivation {
  id: string;
  exam_mode: ExamMode;
  activation_version: number;
  status: ExamModeActivationStatus;
  authority_ref: string;
  reason: string;
  created_at: string;
}

/** Body of POST /university/exams/modes (SetExamModeDto). */
export interface SetExamModeInput {
  exam_mode: ExamMode;
  decision: "approve" | "withdraw";
  authority_ref: string;
  reason: string;
}

export type ExamPeriodStatus = "draft" | "published" | "cancelled" | "superseded" | string;

/** One row of university_exam_periods. */
export interface TertiaryExamPeriod {
  id: string;
  semester_id: string | null;
  name: string;
  start_date: string | null;
  end_date: string | null;
  status: ExamPeriodStatus;
  version: number;
  period_key: string;
  window_opens_at: string | null;
  window_closes_at: string | null;
  window_start_inclusive: boolean;
  window_end_inclusive: boolean;
  published_at: string | null;
  superseded_at: string | null;
  created_at: string;
}

/** Body of POST /university/exams/periods/:id/supersede (SupersedeExamPeriodDto). */
export interface SupersedeExamPeriodInput {
  window_opens_at: string;
  window_closes_at: string;
  window_start_inclusive?: boolean;
  window_end_inclusive?: boolean;
  name?: string;
}

/** Mirrors REGISTRATION_DECISION_STATUSES (university-exam-decision.helper.ts). */
export const REGISTRATION_DECISION_STATUSES = [
  "approved",
  "denied",
  "cancelled",
  "expired",
  "corrected",
] as const;
export type RegistrationDecisionStatus = (typeof REGISTRATION_DECISION_STATUSES)[number];
export type RegistrationStatus = "pending" | RegistrationDecisionStatus | string;

/** One row of university_exam_registrations. No finance or clinical fields exist. */
export interface TertiaryExamRegistration {
  id: string;
  exam_period_id: string | null;
  student_id: string | null;
  course_registration_id: string | null;
  status: RegistrationStatus;
  period_version: number | null;
  registered_instant: string | null;
  registered_local_time: string | null;
  clock_timezone: string | null;
  created_at: string;
}

export interface RegistrationDecisionInput {
  to_status: RegistrationDecisionStatus;
  reason: string;
}

export interface RegistrationDecision {
  id: string;
  registration_id: string;
  from_status: string;
  to_status: string;
  reason: string;
  created_at: string;
}

/** Mirrors ATTEMPT_KINDS (university-exam-attempt.helper.ts). */
export const ATTEMPT_KINDS = ["supplementary", "retake", "deferred"] as const;
export type AttemptKind = (typeof ATTEMPT_KINDS)[number];

export interface ExamAttemptInput {
  attempt_kind: AttemptKind;
  reason: string;
}

export interface ExamAttempt {
  id: string;
  registration_id: string;
  attempt_no: number;
  attempt_kind: AttemptKind;
  reason: string;
  created_at: string;
}

/** One row of university_exam_slips. Carries no payment field by design. */
export interface ExamSlip {
  id: string;
  registration_id: string;
  recipient_student_id: string;
  issued_instant: string;
  local_time: string;
  clock_timezone: string;
  created_at: string;
}

/** One row of university_exam_arrangement_requests. A request is not an approval. */
export interface ExamArrangementRequest {
  id: string;
  registration_id: string;
  reason: string;
  requested_instant: string;
  local_time: string;
  clock_timezone: string;
  created_at: string;
}

/** GET /university/exams/clock (ExamClockProvenanceDto). */
export interface ExamClockProvenance {
  registered_instant: string;
  registered_local_time: string;
  clock_timezone: string;
  calendar_id: string;
  clock_source: string;
}

/** Classified failure, safe to render. Never carries server identifiers. */
export type ExamApiErrorKind =
  | "denied"
  | "not_found"
  | "conflict"
  | "invalid"
  | "offline"
  | "disabled"
  | "rate_limited"
  | "server";

export interface ExamApiErrorInfo {
  kind: ExamApiErrorKind;
  status: number | null;
  code: string | null;
  correlationId: string | null;
}
