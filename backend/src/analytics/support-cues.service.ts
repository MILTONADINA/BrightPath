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
import {
  CueScope,
  SUPPORT_CUE_PAGE_MAX,
  SUPPORT_CUE_STORE,
  SupportCueRow,
  SupportCueStore,
} from './support-cue-store.helper';
import {
  SupportCueReviewInput,
  TERMINAL_FOR_OUTCOME,
  intentReusedConflict,
  isIntentRace,
  replayReviewIntent,
  toReviewWrite,
} from './support-cue-review-intent.helper';

export {
  SUPPORT_CUE_PAGE_MAX,
  SUPPORT_CUE_STORE,
} from './support-cue-store.helper';
export type {
  CueScope,
  SupportCueRow,
  SupportCueStore,
} from './support-cue-store.helper';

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
   * NEEDS_INFO keeps the cue UNDER_REVIEW and its note records the request.
   * A body intent replays the first result; a reused intent with another body
   * is refused. Without an intent, a lost compare-and-set by the same reviewer
   * that reached the same state succeeds; anything else is a conflict.
   */
  async reviewCue(
    scope: CueScope,
    actorId: string,
    cueId: string,
    request: ReviewOutcome | SupportCueReviewInput,
    now: Date,
  ): Promise<{ state: SupportCueState; reviewedAt: Date }> {
    const input = typeof request === 'string' ? null : request;
    const outcome = input ? input.outcome : (request as ReviewOutcome);
    const allowed = await this.store.isReviewerForLeaf(scope, actorId);
    if (!allowed)
      throw new NotFoundException({ code: 'SUPPORT_CUE.NOT_FOUND' });
    const prior = input ? await this.priorReview(scope, input.intentId) : null;
    if (prior && input) return replayReviewIntent(prior, actorId, cueId, input);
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
    const write = input ? toReviewWrite(cueId, input, now) : undefined;
    let applied: boolean;
    try {
      applied = await this.store.applyTransition(
        scope,
        cueId,
        cue.state,
        next,
        actorId,
        write,
      );
    } catch (error) {
      if (!input || !isIntentRace(error)) throw error;
      const raced = await this.priorReview(scope, input.intentId);
      if (!raced) throw intentReusedConflict();
      return replayReviewIntent(raced, actorId, cueId, input);
    }
    if (!applied) {
      const latest = await this.store.findCue(scope, cueId);
      if (latest && latest.state === next && latest.reviewedBy === actorId) {
        return { state: next, reviewedAt: now };
      }
      throw new ConflictException({ code: 'SUPPORT_CUE.STATE_CONFLICT' });
    }
    return { state: next, reviewedAt: now };
  }

  private priorReview(scope: CueScope, intentId: string) {
    return this.store.findReviewByIntent
      ? this.store.findReviewByIntent(scope, intentId)
      : Promise.resolve(null);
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
