import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  ReviewOutcome,
  SupportCueDraftInput,
  SupportCueState,
  buildSupportCueDraft,
  nextCueStateOnContest,
  nextCueStateOnReview,
} from './lms-analytics-recognition.helper';

export interface CueScope {
  tenantId: string;
  organizationId: string;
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

/** The closed state each terminal review outcome produces (FR-005). */
const TERMINAL_FOR_OUTCOME: Record<ReviewOutcome, SupportCueState | null> = {
  CONFIRM: 'CONFIRMED_BY_HUMAN',
  DISMISS: 'DISMISSED',
  NEEDS_INFO: null,
};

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
  applyTransition(
    scope: CueScope,
    cueId: string,
    from: SupportCueState,
    to: SupportCueState,
    reviewerId: string | null,
  ): Promise<boolean>;
}

export const SUPPORT_CUE_STORE = Symbol('SUPPORT_CUE_STORE');

@Injectable()
export class SupportCuesService {
  constructor(
    @Inject(SUPPORT_CUE_STORE) private readonly store: SupportCueStore,
  ) {}

  /**
   * Creates a cue in SUGGESTED. The draft builder is the only constructor, so
   * no path can create a cue in another state or with a health, disability or
   * safeguarding source (FR-005, FR-006). No at-risk or decision state is set.
   */
  async createSuggestedCue(
    scope: CueScope,
    studentId: string,
    input: SupportCueDraftInput,
  ): Promise<{ cueId: string; state: SupportCueState }> {
    const draft = buildSupportCueDraft(input);
    const row: SupportCueRow = {
      id: randomUUID(),
      studentId,
      reasonCodes: [...draft.reasonCodes],
      sources: [...draft.sources],
      missingSources: [...draft.missingSources],
      limits: draft.limits,
      state: draft.state,
      reviewedBy: null,
      reviewedAt: null,
    };
    await this.store.insertCue(scope, row);
    return { cueId: row.id, state: row.state };
  }

  /**
   * Human review outcome (FR-005). CONFIRM and DISMISS are terminal;
   * NEEDS_INFO keeps the cue UNDER_REVIEW. When the compare-and-set loses,
   * a replay by the same reviewer that reached the same state succeeds;
   * anything else is a conflict and the caller reloads.
   */
  async reviewCue(
    scope: CueScope,
    actorId: string,
    cueId: string,
    outcome: ReviewOutcome,
    now: Date,
  ): Promise<{ state: SupportCueState; reviewedAt: Date }> {
    const allowed = await this.store.isReviewerForLeaf(scope, actorId);
    if (!allowed)
      throw new NotFoundException({ code: 'SUPPORT_CUE.NOT_FOUND' });
    const cue = await this.store.findCue(scope, cueId);
    if (!cue) throw new NotFoundException({ code: 'SUPPORT_CUE.NOT_FOUND' });
    if (cue.state === 'CONFIRMED_BY_HUMAN' || cue.state === 'DISMISSED') {
      if (
        cue.reviewedBy === actorId &&
        cue.state === TERMINAL_FOR_OUTCOME[outcome]
      ) {
        return { state: cue.state, reviewedAt: cue.reviewedAt ?? now };
      }
      throw new ConflictException({ code: 'SUPPORT_CUE.STATE_CONFLICT' });
    }
    const next = nextCueStateOnReview(cue.state, outcome, actorId);
    const applied = await this.store.applyTransition(
      scope,
      cueId,
      cue.state,
      next,
      actorId,
    );
    if (!applied) {
      const latest = await this.store.findCue(scope, cueId);
      if (latest && latest.state === next && latest.reviewedBy === actorId) {
        return { state: next, reviewedAt: now };
      }
      throw new ConflictException({ code: 'SUPPORT_CUE.STATE_CONFLICT' });
    }
    return { state: next, reviewedAt: now };
  }

  /** A contest of the underlying indicator reopens a confirmed cue (edge case). */
  async reopenAfterContest(
    scope: CueScope,
    cueId: string,
  ): Promise<SupportCueState> {
    const cue = await this.store.findCue(scope, cueId);
    if (!cue) throw new NotFoundException({ code: 'SUPPORT_CUE.NOT_FOUND' });
    const next = nextCueStateOnContest(cue.state);
    const applied = await this.store.applyTransition(
      scope,
      cueId,
      cue.state,
      next,
      cue.reviewedBy,
    );
    if (!applied)
      throw new ConflictException({ code: 'SUPPORT_CUE.STATE_CONFLICT' });
    return next;
  }

  /** Review queue page (top 100, total always disclosed). */
  async listReviewQueue(
    scope: CueScope,
    actorId: string,
    cursor: string | null,
    limit: number,
  ) {
    if (limit < 1 || limit > SUPPORT_CUE_PAGE_MAX) {
      throw new BadRequestException({ code: 'SUPPORT_CUE.PAGE.LIMIT_INVALID' });
    }
    const allowed = await this.store.isReviewerForLeaf(scope, actorId);
    if (!allowed)
      throw new NotFoundException({ code: 'SUPPORT_CUE.NOT_FOUND' });
    const rows = await this.store.findReviewQueue(scope, cursor, limit + 1);
    const page = rows.slice(0, limit);
    return {
      rows: page.map((row) => ({
        cueId: row.id,
        state: row.state,
        reasonCodes: row.reasonCodes,
        sources: row.sources,
        missingSources: row.missingSources,
        limits: row.limits,
      })),
      nextCursor: rows.length > limit ? page[page.length - 1].id : null,
      totalOpen: await this.store.countOpen(scope),
    };
  }
}
