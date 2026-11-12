import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  ContestOutcome,
  ContestReviewResult,
  assertContestReason,
  reviewContestState,
} from './participation-contest.helper';

export interface ContestScope {
  tenantId: string;
  organizationId: string;
}

export interface ContestRow {
  id: string;
  valueId: string;
  studentId: string;
  raisedBy: string;
  reason: string;
  intentId: string;
  state: 'OPEN' | 'REVIEWED';
  reviewedBy: string | null;
  outcome: ContestOutcome | null;
}

/**
 * Persistence port for contests. It has no method that writes marks,
 * attendance or enrolment: a review cannot change authoritative academic
 * state through this port (FR-003). Every method predicates tenant and leaf.
 */
export interface ParticipationContestStore {
  findValueStudent(
    scope: ContestScope,
    valueId: string,
  ): Promise<string | null>;
  canRaiseFor(
    scope: ContestScope,
    actorId: string,
    studentId: string,
  ): Promise<boolean>;
  isReviewerForLeaf(scope: ContestScope, actorId: string): Promise<boolean>;
  findOpenContestForValue(
    scope: ContestScope,
    valueId: string,
  ): Promise<ContestRow | null>;
  findByIntent(
    scope: ContestScope,
    intentId: string,
  ): Promise<ContestRow | null>;
  findContest(
    scope: ContestScope,
    contestId: string,
  ): Promise<ContestRow | null>;
  /** Inserts the OPEN contest. Throws `INTENT_ALREADY_RECORDED` on a unique race. */
  insertContest(scope: ContestScope, row: ContestRow): Promise<void>;
  /** Compare-and-set from OPEN; returns false when another review already closed it. */
  applyReview(
    scope: ContestScope,
    contestId: string,
    reviewerId: string,
    result: ContestReviewResult,
  ): Promise<boolean>;
}

export const PARTICIPATION_CONTEST_STORE = Symbol(
  'PARTICIPATION_CONTEST_STORE',
);

@Injectable()
export class ParticipationContestsService {
  constructor(
    @Inject(PARTICIPATION_CONTEST_STORE)
    private readonly store: ParticipationContestStore,
  ) {}

  /**
   * Records a contest against one indicator value (FR-003). A retry with the
   * same intent returns the same contest; a second open contest on the same
   * value is a conflict.
   */
  async raiseContest(
    scope: ContestScope,
    actorId: string,
    input: { valueId: string; reason: string; intentId: string },
  ): Promise<{ contestId: string }> {
    const reason = assertContestReason(input.reason);
    const replay = await this.store.findByIntent(scope, input.intentId);
    if (replay) {
      if (replay.valueId !== input.valueId) {
        throw new ConflictException({ code: 'PARTICIPATION.INTENT.REUSED' });
      }
      return { contestId: replay.id };
    }
    const studentId = await this.store.findValueStudent(scope, input.valueId);
    if (!studentId) {
      throw new NotFoundException({ code: 'PARTICIPATION.VALUE.NOT_FOUND' });
    }
    const allowed = await this.store.canRaiseFor(scope, actorId, studentId);
    if (!allowed) {
      throw new NotFoundException({ code: 'PARTICIPATION.VALUE.NOT_FOUND' });
    }
    const open = await this.store.findOpenContestForValue(scope, input.valueId);
    if (open) {
      throw new ConflictException({
        code: 'PARTICIPATION.CONTEST.OPEN_EXISTS',
      });
    }
    const row: ContestRow = {
      id: randomUUID(),
      valueId: input.valueId,
      studentId,
      raisedBy: actorId,
      reason,
      intentId: input.intentId,
      state: 'OPEN',
      reviewedBy: null,
      outcome: null,
    };
    try {
      await this.store.insertContest(scope, row);
    } catch (error) {
      if (
        !(error instanceof Error) ||
        error.message !== 'INTENT_ALREADY_RECORDED'
      ) {
        throw error;
      }
      const raced = await this.store.findByIntent(scope, input.intentId);
      if (!raced) throw error;
      return { contestId: raced.id };
    }
    return { contestId: row.id };
  }

  /**
   * A human reviews an OPEN contest with an outcome (FR-003). NEEDS_INFO keeps
   * it OPEN. Replaying the same review returns success; a different review of
   * an already closed contest is a conflict.
   */
  async reviewContest(
    scope: ContestScope,
    actorId: string,
    contestId: string,
    outcome: ContestOutcome,
  ): Promise<{ state: 'OPEN' | 'REVIEWED'; outcome: ContestOutcome }> {
    const allowed = await this.store.isReviewerForLeaf(scope, actorId);
    if (!allowed) {
      throw new NotFoundException({ code: 'PARTICIPATION.CONTEST.NOT_FOUND' });
    }
    const contest = await this.store.findContest(scope, contestId);
    if (!contest) {
      throw new NotFoundException({ code: 'PARTICIPATION.CONTEST.NOT_FOUND' });
    }
    const result = reviewContestState(outcome);
    if (contest.state === 'REVIEWED') {
      if (contest.reviewedBy === actorId && contest.outcome === outcome) {
        return { state: 'REVIEWED', outcome };
      }
      throw new ConflictException({ code: 'PARTICIPATION.CONTEST.CLOSED' });
    }
    const applied = await this.store.applyReview(
      scope,
      contestId,
      actorId,
      result,
    );
    if (!applied) {
      throw new ConflictException({ code: 'PARTICIPATION.CONTEST.CLOSED' });
    }
    return result;
  }
}
