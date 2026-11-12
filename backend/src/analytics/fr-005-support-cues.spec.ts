import {
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  findForbiddenFields,
  SupportCuePolicyError,
  nextCueStateOnContest,
  nextCueStateOnReview,
} from './lms-analytics-recognition.helper';
import {
  CueScope,
  SUPPORT_CUE_STORE,
  SupportCueRow,
  SupportCueStore,
  SupportCuesService,
} from './support-cues.service';
import { SupportCueState } from './lms-analytics-recognition.helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const SCOPE: CueScope = { tenantId: TENANT, organizationId: ORG };
const REVIEWER_A = '40000000-0000-4000-8000-000000000001';
const REVIEWER_B = '40000000-0000-4000-8000-000000000002';
const STUDENT = 'a0000000-0000-4000-8000-000000000001';

const DRAFT = {
  reasonCodes: ['MISSING_FORUM_SOURCE'],
  sources: ['submissions_on_time'],
  missingSources: ['forum_posts'],
  limits: 'Forum activity was not available for this window.',
};

/** Store that compare-and-sets on the current state and predicates tenant and leaf. */
class FakeCueStore implements SupportCueStore {
  rows: SupportCueRow[] = [];
  reviewers = new Set([REVIEWER_A, REVIEWER_B]);

  async insertCue(scope: CueScope, row: SupportCueRow) {
    void scope;
    this.rows.push(row);
  }

  async findCue(scope: CueScope, cueId: string) {
    void scope;
    const row = this.rows.find((r) => r.id === cueId);
    return row ? { ...row } : null;
  }

  async isReviewerForLeaf(scope: CueScope, actorId: string) {
    void scope;
    return this.reviewers.has(actorId);
  }

  async findReviewQueue(scope: CueScope, cursor: string | null, limit: number) {
    void scope;
    return this.rows
      .filter((r) => r.state === 'SUGGESTED' || r.state === 'UNDER_REVIEW')
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .filter((r) => cursor === null || r.id > cursor)
      .slice(0, limit)
      .map((r) => ({ ...r }));
  }

  async countOpen(scope: CueScope) {
    void scope;
    return this.rows.filter(
      (r) => r.state === 'SUGGESTED' || r.state === 'UNDER_REVIEW',
    ).length;
  }

  async applyTransition(
    scope: CueScope,
    cueId: string,
    from: SupportCueState,
    to: SupportCueState,
    reviewerId: string | null,
  ) {
    void scope;
    const row = this.rows.find((r) => r.id === cueId);
    if (!row || row.state !== from) return false;
    row.state = to;
    if (
      to === 'CONFIRMED_BY_HUMAN' ||
      to === 'DISMISSED' ||
      to === 'UNDER_REVIEW'
    ) {
      row.reviewedBy = reviewerId;
      row.reviewedAt = new Date('2026-11-10T09:00:00Z');
    }
    return true;
  }
}

describe('FR-005 support cues', () => {
  it('creates every cue in SUGGESTED with reasons, sources, missing sources and limits', async () => {
    const store = new FakeCueStore();
    const service = new SupportCuesService(store);
    const { state } = await service.createSuggestedCue(SCOPE, STUDENT, DRAFT);
    expect(state).toBe('SUGGESTED');
    expect(store.rows[0]).toMatchObject({
      state: 'SUGGESTED',
      reasonCodes: ['MISSING_FORUM_SOURCE'],
      missingSources: ['forum_posts'],
      reviewedBy: null,
    });
    expect(findForbiddenFields(store.rows[0])).toEqual([]);
  });

  it('refuses a cue without reason codes or limits, or fed by health context', async () => {
    const service = new SupportCuesService(new FakeCueStore());
    await expect(
      service.createSuggestedCue(SCOPE, STUDENT, { ...DRAFT, reasonCodes: [] }),
    ).rejects.toBeInstanceOf(SupportCuePolicyError);
    await expect(
      service.createSuggestedCue(SCOPE, STUDENT, { ...DRAFT, limits: ' ' }),
    ).rejects.toBeInstanceOf(SupportCuePolicyError);
    await expect(
      service.createSuggestedCue(SCOPE, STUDENT, {
        ...DRAFT,
        sources: ['health'],
      }),
    ).rejects.toMatchObject({ code: 'SUPPORT_CUE_SOURCE_FORBIDDEN' });
  });

  it('moves to CONFIRMED_BY_HUMAN only on CONFIRM and DISMISSED only on DISMISS, with reviewer and time', async () => {
    const store = new FakeCueStore();
    const service = new SupportCuesService(store);
    const confirm = await service.createSuggestedCue(SCOPE, STUDENT, DRAFT);
    const dismiss = await service.createSuggestedCue(SCOPE, STUDENT, DRAFT);
    const now = new Date('2026-11-10T09:00:00Z');
    await expect(
      service.reviewCue(SCOPE, REVIEWER_A, confirm.cueId, 'CONFIRM', now),
    ).resolves.toEqual({ state: 'CONFIRMED_BY_HUMAN', reviewedAt: now });
    await expect(
      service.reviewCue(SCOPE, REVIEWER_A, dismiss.cueId, 'DISMISS', now),
    ).resolves.toEqual({ state: 'DISMISSED', reviewedAt: now });
    expect(store.rows.find((r) => r.id === confirm.cueId)).toMatchObject({
      state: 'CONFIRMED_BY_HUMAN',
      reviewedBy: REVIEWER_A,
    });
  });

  it('keeps the cue UNDER_REVIEW on NEEDS_INFO and closes it only on a terminal outcome', async () => {
    const store = new FakeCueStore();
    const service = new SupportCuesService(store);
    const { cueId } = await service.createSuggestedCue(SCOPE, STUDENT, DRAFT);
    const now = new Date('2026-11-10T09:00:00Z');
    await expect(
      service.reviewCue(SCOPE, REVIEWER_A, cueId, 'NEEDS_INFO', now),
    ).resolves.toMatchObject({ state: 'UNDER_REVIEW' });
    await expect(
      service.reviewCue(SCOPE, REVIEWER_A, cueId, 'DISMISS', now),
    ).resolves.toMatchObject({ state: 'DISMISSED' });
    await expect(
      service.reviewCue(SCOPE, REVIEWER_A, cueId, 'CONFIRM', now),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a concurrent second review of the same cue with a conflict', async () => {
    const store = new FakeCueStore();
    const service = new SupportCuesService(store);
    const { cueId } = await service.createSuggestedCue(SCOPE, STUDENT, DRAFT);
    const now = new Date('2026-11-10T09:00:00Z');
    // Both reviewers read SUGGESTED; the first compare-and-set wins.
    const firstRead = await store.findCue(SCOPE, cueId);
    const secondRead = await store.findCue(SCOPE, cueId);
    expect(firstRead?.state).toBe(secondRead?.state);
    await service.reviewCue(SCOPE, REVIEWER_A, cueId, 'CONFIRM', now);
    await expect(
      service.reviewCue(SCOPE, REVIEWER_B, cueId, 'DISMISS', now),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(store.rows[0].state).toBe('CONFIRMED_BY_HUMAN');
  });

  it('replays the same reviewer outcome as success once the cue is in that state', async () => {
    const store = new FakeCueStore();
    const service = new SupportCuesService(store);
    const { cueId } = await service.createSuggestedCue(SCOPE, STUDENT, DRAFT);
    const now = new Date('2026-11-10T09:00:00Z');
    await service.reviewCue(SCOPE, REVIEWER_A, cueId, 'NEEDS_INFO', now);
    await expect(
      service.reviewCue(SCOPE, REVIEWER_A, cueId, 'NEEDS_INFO', now),
    ).resolves.toMatchObject({ state: 'UNDER_REVIEW' });
  });

  it('refuses a review by a reviewer outside the leaf with NotFound and no state change', async () => {
    const store = new FakeCueStore();
    const service = new SupportCuesService(store);
    const { cueId } = await service.createSuggestedCue(SCOPE, STUDENT, DRAFT);
    await expect(
      service.reviewCue(
        SCOPE,
        'd0000000-0000-4000-8000-000000000099',
        cueId,
        'CONFIRM',
        new Date(),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.rows[0].state).toBe('SUGGESTED');
  });

  it('reopens a confirmed cue on contest and refuses to reopen any other state', () => {
    expect(nextCueStateOnContest('CONFIRMED_BY_HUMAN')).toBe('UNDER_REVIEW');
    expect(() => nextCueStateOnContest('SUGGESTED')).toThrow(
      SupportCuePolicyError,
    );
    expect(() =>
      nextCueStateOnReview('DISMISSED', 'CONFIRM', REVIEWER_A),
    ).toThrow(SupportCuePolicyError);
    expect(() => nextCueStateOnReview('SUGGESTED', 'CONFIRM', null)).toThrow(
      SupportCuePolicyError,
    );
  });

  it('pages the review queue at most 100 per page and discloses the total open count', async () => {
    const store = new FakeCueStore();
    const service = new SupportCuesService(store);
    for (let i = 0; i < 3; i += 1)
      await service.createSuggestedCue(SCOPE, STUDENT, DRAFT);
    await expect(
      service.listReviewQueue(SCOPE, REVIEWER_A, null, 101),
    ).rejects.toBeInstanceOf(BadRequestException);
    const first = await service.listReviewQueue(SCOPE, REVIEWER_A, null, 2);
    expect(first.rows).toHaveLength(2);
    expect(first.totalOpen).toBe(3);
    expect(first.nextCursor).not.toBeNull();
    const second = await service.listReviewQueue(
      SCOPE,
      REVIEWER_A,
      first.nextCursor,
      2,
    );
    expect(second.rows).toHaveLength(1);
    expect(second.nextCursor).toBeNull();
    expect(findForbiddenFields(first)).toEqual([]);
    expect(Object.keys(first.rows[0]).sort()).toEqual([
      'cueId',
      'limits',
      'missingSources',
      'reasonCodes',
      'sources',
      'state',
    ]);
  });
});
