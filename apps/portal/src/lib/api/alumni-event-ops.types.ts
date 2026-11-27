/** Feature 48 event-operations response shapes (split from alumni-event-ops.ts). */
// ---------- response shapes (mirror backend *ResponseDto classes) ----------

export interface AlumniEventOpsPublication {
  publication_id: string; event_id: string; event_version: number;
  state: 'PUBLISHED' | 'SUPERSEDED' | string;
  audience_size: number; capacity: number;
  window_start: string; window_end: string; published_at: string;
}

export interface AlumniEventOpsInvitationDispatch {
  publication_id: string; event_id: string; event_version: number;
  queued: number; dispatched: number; denied: number; failed: number;
  denial_code: string | null;
}

/** Participation never grants any disclosure: the server answers `false` for all three. */
export interface AlumniEventOpsDerivedPermissions { media: false; feedback: false; messaging: false }

export interface AlumniEventOpsCheckIn {
  id: string; event_id: string; event_version: number; occurred_at: string;
  corrects_id: string | null;
  reassessment_required: number;
  derived_permissions: AlumniEventOpsDerivedPermissions;
}

export type AlumniEventOpsAttendanceOutcome = 'PRESENT' | 'ABSENT';

export interface AlumniEventOpsAttendanceDecision {
  id: string; event_id: string; event_version: number; check_in_id: string;
  outcome: AlumniEventOpsAttendanceOutcome; reason: string;
  version: number; supersedes_version: number | null;
  derived_permissions: AlumniEventOpsDerivedPermissions;
}

export interface AlumniEventOpsMediaVersion {
  id: string; event_id: string; version: number; fields: string[]; audience: string;
  state: 'DRAFT' | 'PUBLISHED' | string;
  subject_count: number; published_at: string | null;
}

export interface AlumniEventOpsFeedbackReceipt {
  id: string; event_id: string; version: number; receipt_id: string; audience: string; submitted_at: string;
}

export interface AlumniEventOpsThanksComposed {
  id: string; event_id: string; content_ref: string; channel: string; purpose_approval_id: string; created_at: string;
}

export interface AlumniEventOpsThanksDispatch {
  thanks_id: string; dispatch_id: string; delivery_identity: string;
  delivery_state: 'PENDING' | 'SENT' | 'FAILED';
}

// ---------- errors ----------
