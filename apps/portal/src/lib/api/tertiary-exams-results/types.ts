/**
 * Feature 87 (US-87.9 to US-87.12) wire types for the staff results, custody,
 * report and cached-view screens. Each type mirrors a backend DTO or response
 * in backend/src/university; the backend stays authoritative.
 *
 * Marks are Prisma Decimal(5,2) and arrive as strings; they are never parsed
 * into floating point for display or arithmetic.
 */

/** backend: university-exam-mode.helper.ts EXAM_MODES */
export const TERTIARY_EXAM_MODES = [
  'written',
  'practical',
  'oral',
  'competency',
  'external',
  'digital',
  'take_home',
] as const;
export type TertiaryExamMode = (typeof TERTIARY_EXAM_MODES)[number];

/** backend: university-exam-integrity.helper.ts */
export const TERTIARY_INCIDENT_KINDS = [
  'suspicion',
  'seat_substitution',
  'learner_substitution',
  'exam_version_substitution',
] as const;
export type TertiaryIncidentKind = (typeof TERTIARY_INCIDENT_KINDS)[number];
export const TERTIARY_HANDOVER_KINDS = ['paper', 'digital'] as const;
export type TertiaryHandoverKind = (typeof TERTIARY_HANDOVER_KINDS)[number];

/** backend: university-exam-report.helper.ts REPORT_KINDS */
export const TERTIARY_REPORT_KINDS = [
  'registration',
  'venue-utilisation',
  'sitting-attendance',
  'grading-version',
] as const;
export type TertiaryReportKind = (typeof TERTIARY_REPORT_KINDS)[number];

/** backend: university-exam-view-cache.helper.ts CACHEABLE_VIEW_KEYS */
export const TERTIARY_CACHEABLE_VIEW_KEYS = ['exam_periods', 'exam_timetable'] as const;
export type TertiaryCacheableViewKey = (typeof TERTIARY_CACHEABLE_VIEW_KEYS)[number];

/* ----------------------------- results ---------------------------------- */

export interface TertiaryExamEnterMarkInput {
  registration_id: string;
  /** 0 to 100, at most two decimals, as a string */
  mark: string;
  rubric_ref: string;
  examined_version_ref: string;
}

/** university_exam_mark_entries row as returned by POST /marks */
export interface TertiaryExamMarkEntry {
  id: string;
  registration_id: string;
  mark_version: number;
  script_pseudonym: string;
  mark: string;
  rubric_ref: string;
  examined_version_ref: string;
  created_at: string;
}

/** university_exam_result_approvals row */
export interface TertiaryExamResultApproval {
  id: string;
  mark_id: string;
  approval_kind: string;
  conflict_check: string;
  created_at: string;
}

/** university_exam_result_versions row */
export interface TertiaryExamResultVersion {
  id: string;
  registration_id: string;
  result_version: number;
  mark_id: string;
  supersedes_id: string | null;
  correction_reason: string | null;
  transcript_source_ref: string | null;
  gpa_source_ref: string | null;
  created_at: string;
}

export interface TertiaryExamCorrectionInput {
  mark_id: string;
  correction_reason: string;
  transcript_source_ref: string;
  gpa_source_ref: string;
}

export const TERTIARY_RESULT_DECISION_KINDS = ['supplementary', 'retake', 'deferred'] as const;
export type TertiaryResultDecisionKind = (typeof TERTIARY_RESULT_DECISION_KINDS)[number];

export interface TertiaryExamDecisionInput {
  decision_kind: TertiaryResultDecisionKind;
  reason: string;
  notice_ref: string;
}

/** university_exam_result_decisions row */
export interface TertiaryExamResultDecision {
  id: string;
  result_version_id: string;
  decision_kind: TertiaryResultDecisionKind;
  reason: string;
  notice_ref: string;
  appeal_status: string;
  created_at: string;
}

/* ------------------------------ custody --------------------------------- */

export interface TertiaryModeCustodyProfileInput {
  exam_mode: TertiaryExamMode;
  expected_version: number;
  custody_ref: string;
  identity_ref: string;
  accessible_participation_ref: string;
  timing_ref: string;
  submission_receipt_ref: string;
  interruption_recovery_ref: string;
}

export interface TertiaryModeCustodyProfile extends TertiaryModeCustodyProfileInput {
  id: string;
  profile_version: number;
  created_at: string;
}

export interface TertiaryCustodyGapInput {
  handover_kind: TertiaryHandoverKind;
  gap_from_actor: string;
  gap_to_actor: string;
  gap_reason: string;
}

export interface TertiaryCustodyGap {
  id: string;
  timetable_id: string;
  handover_kind: TertiaryHandoverKind;
  gap_from_actor: string;
  gap_to_actor: string;
  gap_reason: string;
  created_at: string;
}

export interface TertiaryIntegrityIncidentInput {
  timetable_id: string;
  registration_id: string;
  incident_kind: TertiaryIncidentKind;
  reason: string;
  evidence_ref?: string;
}

/** projectIncident(): no evidence, custodian or recorder identity */
export interface TertiaryIntegrityIncident {
  id: string;
  timetable_id: string;
  registration_id: string;
  incident_kind: TertiaryIncidentKind;
  incident_status: 'suspected' | 'denied';
  created_at: string;
}

/* ------------------------------ reports --------------------------------- */

export interface TertiarySuppressibleCell {
  value: number | null;
  suppressed: boolean;
}

export interface TertiaryReportEnvelope {
  report_kind: TertiaryReportKind;
  scope: { tenant_id: string; level: 'tenant' };
  source_version: { watermark: string | null; suppression_policy_version: number };
  denominator: number;
  completeness: 'complete' | 'page_only';
  suppression: { min_cohort_size: number };
  rows: Array<Record<string, unknown>>;
}

/* ---------------------------- view manifest ----------------------------- */

export interface TertiaryViewManifestEntry {
  view_key: TertiaryCacheableViewKey;
  mode: 'cached' | 'connected_only';
  reason: 'POLICY_ENABLED' | 'NO_CACHE_POLICY' | 'CACHE_DISABLED';
  policy_version: number | null;
  max_stale_seconds: number | null;
  expires_at: string | null;
}

export type TertiaryViewPurgeEvent = 'logout' | 'principal_switch' | 'revocation' | 'device_loss';

export interface TertiaryViewManifest {
  principal_id: string;
  tenant_id: string;
  school_scope: 'tenant';
  issued_at: string;
  views: TertiaryViewManifestEntry[];
  connected_only: string[];
  purge_on: TertiaryViewPurgeEvent[];
  uncached_first_load_offline: 'connected_path';
}
