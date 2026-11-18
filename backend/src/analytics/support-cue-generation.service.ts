import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  Completeness,
  IndicatorStatus,
} from './participation-indicator.helper';
import {
  SupportCueDraft,
  SupportCuePolicyError,
} from './lms-analytics-recognition.helper';
import { draftSupportCueFromIndicator } from './support-cue-generator.helper';
import {
  CueScope,
  SUPPORT_CUE_STORE,
  SupportCueRow,
  SupportCueStore,
} from './support-cues.service';

/** Stored indicator value as the generator needs it (no raw activity). */
export interface StoredIndicatorValue {
  studentId: string;
  completeness: Completeness;
}

/** Persistence port for generation. Every method predicates tenant and leaf. */
export interface SupportCueGenerationStore extends SupportCueStore {
  /** Generation asks for the generate capability; review for the review one. */
  isReviewerForLeaf(
    scope: CueScope,
    actorId: string,
    purpose?: 'generate' | 'review',
  ): Promise<boolean>;
  findIndicatorValue(
    scope: CueScope,
    valueId: string,
  ): Promise<StoredIndicatorValue | null>;
  findByIntent(
    scope: CueScope,
    intentId: string,
  ): Promise<SupportCueRow | null>;
}

/** Derives the indicator status from its stored completeness block (FR-001). */
export function statusFromCompleteness(
  completeness: Completeness,
): IndicatorStatus {
  if (completeness.present.length === 0) return 'NO_DATA';
  return completeness.missing.length + completeness.stale.length === 0
    ? 'COMPLETE'
    : 'PARTIAL';
}

/**
 * US-63.2 / FR-005: generates a SUGGESTED support cue from one stored
 * indicator value. Only a PARTIAL value yields a cue; a complete or empty value
 * is refused with no write. The intent id makes a retry return the same cue.
 */
@Injectable()
export class SupportCueGenerationService {
  constructor(
    @Inject(SUPPORT_CUE_STORE)
    private readonly store: SupportCueGenerationStore,
  ) {}

  async generateFromIndicatorValue(
    scope: CueScope,
    actorId: string,
    input: { valueId: string; intentId: string },
  ): Promise<{ cueId: string; state: 'SUGGESTED' }> {
    const allowed = await this.store.isReviewerForLeaf(
      scope,
      actorId,
      'generate',
    );
    if (!allowed) {
      throw new NotFoundException({ code: 'SUPPORT_CUE.VALUE.NOT_FOUND' });
    }
    const replay = await this.store.findByIntent(scope, input.intentId);
    if (replay) return this.replayOrConflict(replay, input.valueId);

    const stored = await this.store.findIndicatorValue(scope, input.valueId);
    if (!stored) {
      throw new NotFoundException({ code: 'SUPPORT_CUE.VALUE.NOT_FOUND' });
    }
    let draft: SupportCueDraft | null;
    try {
      draft = draftSupportCueFromIndicator({
        status: statusFromCompleteness(stored.completeness),
        completeness: stored.completeness,
      });
    } catch (error) {
      if (error instanceof SupportCuePolicyError) {
        throw new UnprocessableEntityException({ code: error.code });
      }
      throw error;
    }
    if (!draft) {
      throw new UnprocessableEntityException({
        code: 'SUPPORT_CUE.NO_INCOMPLETE_ACTIVITY',
      });
    }
    const row: SupportCueRow = {
      id: randomUUID(),
      studentId: stored.studentId,
      reasonCodes: [...draft.reasonCodes],
      sources: [...draft.sources],
      missingSources: [...draft.missingSources],
      limits: draft.limits,
      state: draft.state,
      reviewedBy: null,
      reviewedAt: null,
      intentId: input.intentId,
      sourceValueId: input.valueId,
    };
    try {
      await this.store.insertCue(scope, row);
    } catch (error) {
      if (
        !(error instanceof Error) ||
        error.message !== 'INTENT_ALREADY_RECORDED'
      ) {
        throw error;
      }
      const raced = await this.store.findByIntent(scope, input.intentId);
      if (!raced) throw error;
      return this.replayOrConflict(raced, input.valueId);
    }
    return { cueId: row.id, state: draft.state };
  }

  private replayOrConflict(
    cue: SupportCueRow,
    valueId: string,
  ): { cueId: string; state: 'SUGGESTED' } {
    if (cue.sourceValueId !== valueId) {
      throw new ConflictException({ code: 'SUPPORT_CUE.INTENT.REUSED' });
    }
    return { cueId: cue.id, state: 'SUGGESTED' };
  }
}
