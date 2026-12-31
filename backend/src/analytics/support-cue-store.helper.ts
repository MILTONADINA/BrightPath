import type { SupportCueState } from './lms-analytics-recognition.helper';
import type {
  SupportCueReviewRecord,
  SupportCueReviewWrite,
} from './support-cue-review-intent.helper';

/**
 * Support cue persistence port and row types (FR-005), kept out of
 * support-cues.service.ts so the service stays under its line cap. The
 * service re-exports every name, so existing imports keep working.
 */

export interface CueScope {
  tenantId: string;
  organizationId: string;
  /**
   * When set, the queue and its count cover only these learners. Route reads
   * set it from `supportCueAudience`; unset is the administrator's whole leaf.
   */
  studentIds?: readonly string[];
}

export interface SupportCueRow {
  id: string;
  studentId: string;
  reasonCodes: string[];
  sources: string[];
  missingSources: string[];
  limits: string;
  state: SupportCueState;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  /** Set only for cues created by an idempotent generation request. */
  intentId?: string | null;
  sourceValueId?: string | null;
}

export const SUPPORT_CUE_PAGE_MAX = 100;

/**
 * Persistence port for support cues. Every method predicates tenant and leaf.
 * `applyTransition` is a compare-and-set on the current state, so two reviews
 * of the same cue cannot both succeed (the losing request gets a conflict).
 */
export interface SupportCueStore {
  insertCue(scope: CueScope, row: SupportCueRow): Promise<void>;
  findCue(scope: CueScope, cueId: string): Promise<SupportCueRow | null>;
  isReviewerForLeaf(scope: CueScope, actorId: string): Promise<boolean>;
  /** Keyset page of open cues (SUGGESTED or UNDER_REVIEW), ordered by id. */
  findReviewQueue(
    scope: CueScope,
    cursor: string | null,
    limit: number,
  ): Promise<SupportCueRow[]>;
  countOpen(scope: CueScope): Promise<number>;
  /** The review recorded under a body intent_id, if any (FR-005 replay). */
  findReviewByIntent?(
    scope: CueScope,
    intentId: string,
  ): Promise<SupportCueReviewRecord | null>;
  /** With `review`, the review row and audit row commit with the change. */
  applyTransition(
    scope: CueScope,
    cueId: string,
    from: SupportCueState,
    to: SupportCueState,
    reviewerId: string | null,
    review?: SupportCueReviewWrite,
  ): Promise<boolean>;
}

export const SUPPORT_CUE_STORE = Symbol('SUPPORT_CUE_STORE');
