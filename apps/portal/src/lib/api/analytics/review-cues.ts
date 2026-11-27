import { backendApi } from '../backendApi';

/**
 * Support review cues (feature 63, FR-007): backed by
 * GET /analytics/advanced/students-at-risk, which now returns a SUGGESTED cue
 * per learner. A cue is a prompt for human review, never a finding: it carries
 * reason codes, sources and limits, with no score, level or at-risk label.
 * Tenant is derived server-side from the JWT; the client sends no tenant id.
 */
export interface ReviewCue {
  reasonCodes: string[];
  sources: string[];
  missingSources: string[];
  limits: string;
  state: 'SUGGESTED';
}

export interface ReviewCueRow {
  studentId: string;
  name: string;
  admissionNumber: string;
  class: string;
  cue: ReviewCue;
  /** Present when the list was truncated, so a partial list is never the whole. */
  totalCues?: number;
  limit?: number;
}

const REASON_LABELS: Record<string, string> = {
  LOW_ACADEMIC_SIGNAL: 'Recorded grades are below the usual range',
  LOW_ATTENDANCE_SIGNAL: 'Recorded attendance is below the usual range',
  LEGACY_SIGNAL: 'Raised by an older automatic rule',
};

/** Plain-language label for a cue reason code; unknown codes show as sent. */
export function cueReasonLabel(code: string): string {
  return REASON_LABELS[code] ?? code;
}

export async function fetchReviewCues(): Promise<ReviewCueRow[]> {
  const { data } = await backendApi.get<ReviewCueRow[]>(
    '/analytics/advanced/students-at-risk',
  );
  return Array.isArray(data) ? data : [];
}
