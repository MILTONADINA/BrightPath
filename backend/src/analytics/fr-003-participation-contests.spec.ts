import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  ContestRow,
  ContestScope,
  ParticipationContestStore,
  ParticipationContestsService,
} from './participation-contests.service';
import { reviewContestState } from './participation-contest.helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const SCOPE: ContestScope = { tenantId: TENANT, organizationId: ORG };
const LEARNER = 'a0000000-0000-4000-8000-000000000001';
const VALUE = 'b0000000-0000-4000-8000-000000000001';
const REVIEWER = '40000000-0000-4000-8000-000000000001';
const INTENT = 'c0000000-0000-4000-8000-000000000001';

/** In-memory store that records method names so a review can be shown not to touch academic writes. */
class FakeContestStore implements ParticipationContestStore {
  calls: string[] = [];
  contests: ContestRow[] = [];
  rows = new Map<string, string>([[VALUE, LEARNER]]);
  raisers = new Set<string>([LEARNER]);
  reviewers = new Set<string>([REVIEWER]);

  async findValueStudent(scope: ContestScope, valueId: string) {
    this.calls.push('findValueStudent');
    void scope;
    return this.rows.get(valueId) ?? null;
  }

  async canRaiseFor(scope: ContestScope, actorId: string, studentId: string) {
    this.calls.push('canRaiseFor');
    void scope;
    return this.raisers.has(actorId) && actorId === studentId;
  }

  async isReviewerForLeaf(scope: ContestScope, actorId: string) {
    this.calls.push('isReviewerForLeaf');
    void scope;
    return this.reviewers.has(actorId);
  }

  async findOpenContestForValue(scope: ContestScope, valueId: string) {
    this.calls.push('findOpenContestForValue');
    void scope;
    return (
      this.contests.find((c) => c.valueId === valueId && c.state === 'OPEN') ??
      null
    );
  }

  async findByIntent(scope: ContestScope, intentId: string) {
    this.calls.push('findByIntent');
    void scope;
    return this.contests.find((c) => c.intentId === intentId) ?? null;
  }

  async findContest(scope: ContestScope, contestId: string) {
    this.calls.push('findContest');
    void scope;
    return this.contests.find((c) => c.id === contestId) ?? null;
  }

  async insertContest(scope: ContestScope, row: ContestRow) {
    this.calls.push('insertContest');
    void scope;
    if (this.contests.some((c) => c.intentId === row.intentId)) {
      throw new Error('INTENT_ALREADY_RECORDED');
    }
    this.contests.push(row);
  }

  async applyReview(
    scope: ContestScope,
    contestId: string,
    reviewerId: string,
    result: ReturnType<typeof reviewContestState>,
  ) {
    this.calls.push('applyReview');
    void scope;
    const row = this.contests.find((c) => c.id === contestId);
    if (!row || row.state !== 'OPEN') return false;
    Object.assign(row, {
      state: result.state,
      reviewedBy: reviewerId,
      outcome: result.outcome,
    });
    return true;
  }
}

describe('FR-003 participation contests', () => {
  it('keeps NEEDS_INFO open; UPHELD and REJECTED close the contest', () => {
    expect(reviewContestState('NEEDS_INFO')).toEqual({
      state: 'OPEN',
      outcome: 'NEEDS_INFO',
    });
    expect(reviewContestState('UPHELD')).toEqual({
      state: 'REVIEWED',
      outcome: 'UPHELD',
    });
    expect(reviewContestState('REJECTED')).toEqual({
      state: 'REVIEWED',
      outcome: 'REJECTED',
    });
  });

  it('records a contest against a value once and returns the same id on an intent retry', async () => {
    const store = new FakeContestStore();
    const service = new ParticipationContestsService(store);
    const first = await service.raiseContest(SCOPE, LEARNER, {
      valueId: VALUE,
      reason: 'Forum posts were missing from my count',
      intentId: INTENT,
    });
    const retry = await service.raiseContest(SCOPE, LEARNER, {
      valueId: VALUE,
      reason: 'Forum posts were missing from my count',
      intentId: INTENT,
    });
    expect(retry.contestId).toBe(first.contestId);
    expect(store.contests).toHaveLength(1);
    expect(store.contests[0]).toMatchObject({
      state: 'OPEN',
      raisedBy: LEARNER,
      studentId: LEARNER,
    });
  });

  it('refuses a reused intent for a different value with a conflict', async () => {
    const store = new FakeContestStore();
    store.rows.set('b0000000-0000-4000-8000-000000000002', LEARNER);
    const service = new ParticipationContestsService(store);
    await service.raiseContest(SCOPE, LEARNER, {
      valueId: VALUE,
      reason: 'reason',
      intentId: INTENT,
    });
    await expect(
      service.raiseContest(SCOPE, LEARNER, {
        valueId: 'b0000000-0000-4000-8000-000000000002',
        reason: 'reason',
        intentId: INTENT,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a second open contest on the same value with a conflict', async () => {
    const store = new FakeContestStore();
    const service = new ParticipationContestsService(store);
    await service.raiseContest(SCOPE, LEARNER, {
      valueId: VALUE,
      reason: 'first',
      intentId: INTENT,
    });
    await expect(
      service.raiseContest(SCOPE, LEARNER, {
        valueId: VALUE,
        reason: 'second',
        intentId: 'c0000000-0000-4000-8000-000000000002',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('denies a contest by someone who is not the learner or an authorised representative', async () => {
    const store = new FakeContestStore();
    const service = new ParticipationContestsService(store);
    await expect(
      service.raiseContest(SCOPE, REVIEWER, {
        valueId: VALUE,
        reason: 'reason',
        intentId: INTENT,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.contests).toHaveLength(0);
  });

  it('refuses an unknown or out-of-scope value with NotFound and a blank reason with 400', async () => {
    const store = new FakeContestStore();
    const service = new ParticipationContestsService(store);
    await expect(
      service.raiseContest(SCOPE, LEARNER, {
        valueId: 'b0000000-0000-4000-8000-0000000000ff',
        reason: 'reason',
        intentId: INTENT,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.raiseContest(SCOPE, LEARNER, {
        valueId: VALUE,
        reason: '   ',
        intentId: INTENT,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('reviews an open contest with an outcome and replays the same review as success', async () => {
    const store = new FakeContestStore();
    const service = new ParticipationContestsService(store);
    const { contestId } = await service.raiseContest(SCOPE, LEARNER, {
      valueId: VALUE,
      reason: 'reason',
      intentId: INTENT,
    });
    await expect(
      service.reviewContest(SCOPE, REVIEWER, contestId, 'NEEDS_INFO'),
    ).resolves.toEqual({ state: 'OPEN', outcome: 'NEEDS_INFO' });
    await expect(
      service.reviewContest(SCOPE, REVIEWER, contestId, 'UPHELD'),
    ).resolves.toEqual({ state: 'REVIEWED', outcome: 'UPHELD' });
    await expect(
      service.reviewContest(SCOPE, REVIEWER, contestId, 'UPHELD'),
    ).resolves.toEqual({ state: 'REVIEWED', outcome: 'UPHELD' });
    await expect(
      service.reviewContest(SCOPE, REVIEWER, contestId, 'REJECTED'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('denies a review by a reviewer with no leaf assignment', async () => {
    const store = new FakeContestStore();
    const service = new ParticipationContestsService(store);
    const { contestId } = await service.raiseContest(SCOPE, LEARNER, {
      valueId: VALUE,
      reason: 'reason',
      intentId: INTENT,
    });
    await expect(
      service.reviewContest(
        SCOPE,
        'd0000000-0000-4000-8000-000000000099',
        contestId,
        'UPHELD',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('never calls an academic write through the contest store (marks, attendance, enrolment)', async () => {
    const store = new FakeContestStore();
    const service = new ParticipationContestsService(store);
    const { contestId } = await service.raiseContest(SCOPE, LEARNER, {
      valueId: VALUE,
      reason: 'reason',
      intentId: INTENT,
    });
    store.calls = [];
    await service.reviewContest(SCOPE, REVIEWER, contestId, 'UPHELD');
    expect(store.calls.sort()).toEqual(
      ['applyReview', 'findContest', 'isReviewerForLeaf'].sort(),
    );
    expect(store.calls.join(',')).not.toMatch(/mark|attendance|enrol/i);
  });
});
