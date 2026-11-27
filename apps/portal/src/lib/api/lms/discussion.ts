/**
 * LMS discussion operations (feature 67, BPB-LMS-DISCUSSION-UNLOCKING).
 *
 * Typed calls onto the NestJS routes in
 * backend/src/lms/lms-discussion-{thread,unlocking,curation}.controller.ts.
 * The browser never decides visibility or authority: every read renders the
 * server's projection and every mutation is one versioned transition the
 * server authorizes. Each mutation sends the same intent id twice (the
 * `Idempotency-Key` header and the body `intent_id`), and the caller reuses
 * it when it retries the same user intent, so a lost response never creates
 * a second transition.
 */

import { backendApi } from '../backendApi';
import { plainTextToLmsRichText } from './topics';

// ============================================================================
// WIRE TYPES (mirror backend/src/lms/lms-discussion-visibility.helper.ts and
// lmsTransitionView in lms-discussion-transition.engine.ts)
// ============================================================================

/** Server-applied visibility state of one contribution. */
export type LmsContributionState = 'visible' | 'quarantined' | 'withheld';

/**
 * Safe summary of a moderation decision affecting one contribution. The
 * server returns it only to the contribution's author and to moderators; it
 * never carries a reason, evidence or safeguarding detail.
 */
export interface LmsModerationSummary {
  transition_id: string;
  operation: 'quarantine' | 'block';
  state: 'in_effect' | 'appealed';
  /** True only when the server allows an appeal of this decision now. */
  appealable: boolean;
  recorded_at: string;
}

export interface LmsContributionView {
  id: string;
  parent_id: string | null;
  author_id: string;
  created_at: string;
  version: number;
  /** null when the server withholds the bytes. */
  body: string | null;
  state: LmsContributionState;
  pinned: boolean;
  endorsed_version: number | null;
  /** Author/moderator only; absent or null for everyone else. */
  moderation?: LmsModerationSummary | null;
  /**
   * Current version of the author's participant interaction in this thread,
   * the base version a block needs. Missing means block stays disabled.
   */
  participant_version?: number | null;
}

/** Thread lock state and the topic version lock and reopen need as base. */
export interface LmsThreadState {
  locked: boolean;
  version: number;
}

export interface LmsThreadCursor {
  after_created_at: string;
  after_id: string;
}

export interface LmsThreadPage {
  items: LmsContributionView[];
  next_cursor: LmsThreadCursor | null;
  /**
   * The exact feature-67 capability ids the server grants the caller for this
   * thread. A missing list grants nothing (deny by default).
   */
  viewer_capabilities?: string[];
  /** Missing means lock state is unknown: lock and reopen stay disabled. */
  thread?: LmsThreadState | null;
}

/** Public, minimum-disclosure view of a recorded transition. */
export interface LmsTransitionView {
  transition_id: string;
  operation: string;
  object_kind: string;
  object_id: string;
  base_version: number;
  result_version: number;
  recorded_at: string;
}

/** The only thing an escalation returns: an opaque case id. */
export interface LmsEscalationReceipt {
  case_id: string;
  transition_id: string;
}

// ============================================================================
// REQUEST BODIES (mirror backend/src/lms/dto/lms-discussion-unlocking.dto.ts)
// ============================================================================

/** Bounds equal the backend DTO constants (lms-discussion-unlocking.helper.ts). */
export const LMS_REPLY_BODY_MAX = 5000;
export const LMS_REASON_MAX = 500;
export const LMS_EVIDENCE_REF_MAX = 200;
export const LMS_SAFEGUARDING_NOTE_MAX = 5000;
export const LMS_THREAD_PAGE_SIZE = 25;

export interface LmsTransitionInput {
  base_version: number;
  reason: string;
  evidence_ref?: string;
}

export interface LmsReplyInput {
  body: string;
  parent_id?: string;
}

export interface LmsCorrectInput extends LmsTransitionInput {
  body: string;
}

export interface LmsEscalateInput extends LmsTransitionInput {
  safeguarding_note: string;
}

export interface LmsBlockInput extends LmsTransitionInput {
  topic_id: string;
}

// ============================================================================
// TRANSPORT
// ============================================================================

function intentHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

async function postIntent<T>(path: string, body: object, intentId: string): Promise<T> {
  const { data } = await backendApi.post<T>(
    path,
    { ...body, intent_id: intentId },
    intentHeaders(intentId),
  );
  return data;
}

function trimmedTransition(input: LmsTransitionInput): LmsTransitionInput {
  const evidence = input.evidence_ref?.trim();
  return {
    base_version: input.base_version,
    reason: input.reason.trim(),
    ...(evidence ? { evidence_ref: evidence } : {}),
  };
}

// ============================================================================
// READ
// ============================================================================

/** GET /lms/topics/:id/contributions — one keyset page (at most 100 rows). */
export async function fetchLmsThread(
  topicId: string,
  cursor: LmsThreadCursor | null,
  limit: number = LMS_THREAD_PAGE_SIZE,
): Promise<LmsThreadPage> {
  const params: Record<string, string | number> = { limit: Math.min(limit, 100) };
  if (cursor) {
    params.after_created_at = cursor.after_created_at;
    params.after_id = cursor.after_id;
  }
  const { data } = await backendApi.get<LmsThreadPage>(
    `/lms/topics/${encodeURIComponent(topicId)}/contributions`,
    { params },
  );
  return {
    ...data,
    items: Array.isArray(data?.items) ? data.items : [],
    next_cursor: data?.next_cursor ?? null,
  };
}

// ============================================================================
// MUTATIONS (each: one user intent, one intent id, reused on retry)
// ============================================================================

/**
 * POST /lms/topics/:id/replies — served by the feature 68 reply model
 * (OP-DEDUP-FU-PORTAL-DISCUSSION): rich-text body and `parent_reply_id`.
 */
export function postLmsReply(topicId: string, input: LmsReplyInput, intentId: string) {
  const body: { body: Record<string, unknown>; parent_reply_id?: string } = {
    body: plainTextToLmsRichText(input.body),
  };
  if (input.parent_id) body.parent_reply_id = input.parent_id;
  return postIntent<LmsTransitionView>(
    `/lms/topics/${encodeURIComponent(topicId)}/replies`,
    body,
    intentId,
  );
}

/** POST /lms/contributions/:id/correct */
export function correctLmsContribution(id: string, input: LmsCorrectInput, intentId: string) {
  return postIntent<LmsTransitionView>(
    `/lms/contributions/${encodeURIComponent(id)}/correct`,
    { ...trimmedTransition(input), body: input.body.trim() },
    intentId,
  );
}

/** POST /lms/contributions/:id/report */
export function reportLmsContribution(id: string, input: LmsTransitionInput, intentId: string) {
  return postIntent<LmsTransitionView>(
    `/lms/contributions/${encodeURIComponent(id)}/report`,
    trimmedTransition(input),
    intentId,
  );
}

/** POST /lms/contributions/:id/quarantine */
export function quarantineLmsContribution(id: string, input: LmsTransitionInput, intentId: string) {
  return postIntent<LmsTransitionView>(
    `/lms/contributions/${encodeURIComponent(id)}/quarantine`,
    trimmedTransition(input),
    intentId,
  );
}

/** POST /lms/contributions/:id/escalate — returns an opaque case id only. */
export function escalateLmsContribution(id: string, input: LmsEscalateInput, intentId: string) {
  return postIntent<LmsEscalationReceipt>(
    `/lms/contributions/${encodeURIComponent(id)}/escalate`,
    { ...trimmedTransition(input), safeguarding_note: input.safeguarding_note.trim() },
    intentId,
  );
}

/** POST /lms/contributions/:id/pin */
export function pinLmsContribution(id: string, input: LmsTransitionInput, intentId: string) {
  return postIntent<LmsTransitionView>(
    `/lms/contributions/${encodeURIComponent(id)}/pin`,
    trimmedTransition(input),
    intentId,
  );
}

/** POST /lms/participants/:id/block */
export function blockLmsParticipant(participantId: string, input: LmsBlockInput, intentId: string) {
  return postIntent<LmsTransitionView>(
    `/lms/participants/${encodeURIComponent(participantId)}/block`,
    { ...trimmedTransition(input), topic_id: input.topic_id },
    intentId,
  );
}

/** POST /lms/moderation/:transitionId/appeal */
export function appealLmsModeration(transitionId: string, input: LmsTransitionInput, intentId: string) {
  return postIntent<LmsTransitionView>(
    `/lms/moderation/${encodeURIComponent(transitionId)}/appeal`,
    trimmedTransition(input),
    intentId,
  );
}

/** POST /lms/topics/:id/lock */
export function lockLmsTopic(topicId: string, input: LmsTransitionInput, intentId: string) {
  return postIntent<LmsTransitionView>(
    `/lms/topics/${encodeURIComponent(topicId)}/lock`,
    trimmedTransition(input),
    intentId,
  );
}

/** POST /lms/topics/:id/reopen (separate capability from lock) */
export function reopenLmsTopic(topicId: string, input: LmsTransitionInput, intentId: string) {
  return postIntent<LmsTransitionView>(
    `/lms/topics/${encodeURIComponent(topicId)}/reopen`,
    trimmedTransition(input),
    intentId,
  );
}

/** POST /lms/answers/:id/endorse */
export function endorseLmsAnswer(answerId: string, input: LmsTransitionInput, intentId: string) {
  return postIntent<LmsTransitionView>(
    `/lms/answers/${encodeURIComponent(answerId)}/endorse`,
    trimmedTransition(input),
    intentId,
  );
}
