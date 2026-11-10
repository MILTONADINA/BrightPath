import { backendApi } from '../backendApi';

/**
 * Support cue review queue (feature 63, FR-005, US-63.2). A cue is a suggestion
 * for a person to review, never a decision. Only a reviewer holding the review
 * capability for the school receives the queue; the tenant is derived from the
 * session and the school is the caller's own.
 */
export type SupportCueReviewOutcome = 'CONFIRM' | 'DISMISS' | 'NEEDS_INFO';

export interface SupportCueQueueRow {
  cueId: string;
  state: 'SUGGESTED' | 'UNDER_REVIEW';
  reasonCodes: string[];
  sources: string[];
  missingSources: string[];
  limits: string;
}

export interface SupportCueQueuePage {
  rows: SupportCueQueueRow[];
  nextCursor: string | null;
  /** Total open cues, always disclosed so a partial page is never the whole. */
  totalOpen: number;
}

export async function fetchSupportCueQueue(
  organizationId: string,
): Promise<SupportCueQueuePage> {
  const { data } = await backendApi.get<SupportCueQueuePage>(
    '/analytics/support-cues/review-queue',
    { params: { organization_id: organizationId, limit: 50 } },
  );
  return data;
}

export async function reviewSupportCue(
  cueId: string,
  outcome: SupportCueReviewOutcome,
): Promise<void> {
  await backendApi.post(`/analytics/support-cues/${cueId}/review`, { outcome });
}
