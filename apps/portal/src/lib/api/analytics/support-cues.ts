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
    '/analytics/support-cues',
    { params: { organization_id: organizationId, limit: 50 } },
  );
  return data;
}

/**
 * Records a human review (spec body `{ intent_id, outcome, note }`). The
 * intent is created once per review attempt by the caller and sent as both the
 * body intent and the Idempotency-Key, so a retried request replays the first
 * result instead of reviewing twice.
 */
export async function reviewSupportCue(
  cueId: string,
  outcome: SupportCueReviewOutcome,
  intentId: string,
  note?: string,
): Promise<void> {
  await backendApi.post(
    `/analytics/support-cues/${cueId}/review`,
    { intent_id: intentId, outcome, ...(note ? { note } : {}) },
    { headers: { 'Idempotency-Key': intentId } },
  );
}

/** One learner with the open cues waiting for a person (J062). No score exists. */
export interface SupportCueLearner {
  studentId: string;
  firstName: string;
  lastName: string;
  admissionNumber: string;
  cues: SupportCueQueueRow[];
}

export interface SupportCueLearnerPage {
  rows: SupportCueLearner[];
  nextCursor: string | null;
  pagination: 'LIVE_KEYSET';
}

export async function fetchSupportCueLearners(
  organizationId: string,
  cursor?: string,
): Promise<SupportCueLearnerPage> {
  const { data } = await backendApi.get<SupportCueLearnerPage>(
    '/analytics/support-cues/learners',
    {
      params: {
        organization_id: organizationId,
        limit: 50,
        ...(cursor ? { cursor } : {}),
      },
    },
  );
  return data;
}
