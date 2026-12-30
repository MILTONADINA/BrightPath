import { ConflictException } from '@nestjs/common';
import { SupportCuesService, SupportCueStore } from './support-cues.service';
import { supportCueReviewDigest } from './support-cue-review-intent.helper';

const scope = { tenantId: 't1', organizationId: 'o1' };
const now = new Date('2026-01-01T00:00:00Z');

function mk(over: Partial<Record<keyof SupportCueStore, jest.Mock>> = {}) {
  const store = {
    insertCue: jest.fn(),
    findCue: jest.fn(),
    isReviewerForLeaf: jest.fn().mockResolvedValue(true),
    findReviewQueue: jest.fn(),
    countOpen: jest.fn().mockResolvedValue(7),
    applyTransition: jest.fn().mockResolvedValue(true),
    ...over,
  } as unknown as SupportCueStore;
  return { store, svc: new SupportCuesService(store) };
}
const cue = (
  state: string,
  by: string | null = 'rev',
  at: Date | null = null,
) => ({
  id: 'c1',
  studentId: 's',
  reasonCodes: [],
  sources: [],
  missingSources: [],
  limits: 'l',
  state,
  reviewedBy: by,
  reviewedAt: at,
});

describe('SupportCuesService extra branches', () => {
  it('reviews without a review-intent reader', async () => {
    const { store, svc } = mk();
    (store.findCue as jest.Mock).mockResolvedValue(cue('SUGGESTED', null));
    const result = await svc.reviewCue(
      scope,
      'rev',
      'c1',
      {
        outcome: 'NEEDS_INFO',
        intentId: 'idem-test-1',
        note: 'more',
      } as never,
      now,
    );
    expect(result.state).toBe('UNDER_REVIEW');
    expect(store.applyTransition).toHaveBeenCalled();
  });

  it('terminal same-reviewer replay falls back to now when reviewedAt is null', async () => {
    const { store, svc } = mk();
    (store.findCue as jest.Mock).mockResolvedValue(cue('CONFIRMED_BY_HUMAN'));
    await expect(
      svc.reviewCue(scope, 'rev', 'c1', 'CONFIRM' as never, now),
    ).resolves.toEqual({
      state: 'CONFIRMED_BY_HUMAN',
      reviewedAt: now,
    });
  });

  it('intent race replays the winner when it is found', async () => {
    const note = null;
    const prior = {
      cueId: 'c1',
      reviewerId: 'rev',
      toState: 'CONFIRMED_BY_HUMAN',
      createdAt: new Date('2025-12-31T00:00:00Z'),
      requestDigest: supportCueReviewDigest('c1', 'CONFIRM' as never, note),
    };
    const find = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(prior);
    const { store, svc } = mk({ findReviewByIntent: find });
    (store.findCue as jest.Mock).mockResolvedValue(cue('UNDER_REVIEW'));
    (store.applyTransition as jest.Mock).mockRejectedValue(
      new Error('INTENT_ALREADY_RECORDED'),
    );
    const r = await svc.reviewCue(
      scope,
      'rev',
      'c1',
      { outcome: 'CONFIRM', intentId: 'idem-test-1', note } as never,
      now,
    );
    expect(r).toEqual({
      state: 'CONFIRMED_BY_HUMAN',
      reviewedAt: prior.createdAt,
    });
  });

  it('intent race with no winner is a reuse conflict; other errors rethrow', async () => {
    const find = jest.fn().mockResolvedValue(null);
    const { store, svc } = mk({ findReviewByIntent: find });
    (store.findCue as jest.Mock).mockResolvedValue(cue('UNDER_REVIEW'));
    (store.applyTransition as jest.Mock).mockRejectedValueOnce(
      new Error('INTENT_ALREADY_RECORDED'),
    );
    const input = {
      outcome: 'CONFIRM',
      intentId: 'idem-test-1',
      note: null,
    } as never;
    await expect(
      svc.reviewCue(scope, 'rev', 'c1', input, now),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    (store.applyTransition as jest.Mock).mockRejectedValueOnce(
      new Error('db down'),
    );
    await expect(svc.reviewCue(scope, 'rev', 'c1', input, now)).rejects.toThrow(
      'db down',
    );
    (store.applyTransition as jest.Mock).mockRejectedValueOnce(
      new Error('INTENT_ALREADY_RECORDED'),
    );
    await expect(
      svc.reviewCue(scope, 'rev', 'c1', 'CONFIRM' as never, now),
    ).rejects.toThrow('INTENT_ALREADY_RECORDED');
  });

  it('lost compare-and-set by same reviewer at next state succeeds', async () => {
    const { store, svc } = mk();
    (store.findCue as jest.Mock)
      .mockResolvedValueOnce(cue('UNDER_REVIEW', null))
      .mockResolvedValueOnce(cue('CONFIRMED_BY_HUMAN', 'rev'));
    (store.applyTransition as jest.Mock).mockResolvedValue(false);
    const r = await svc.reviewCue(scope, 'rev', 'c1', 'CONFIRM' as never, now);
    expect(r).toEqual({ state: 'CONFIRMED_BY_HUMAN', reviewedAt: now });
  });

  it('lost compare-and-set by other reviewer conflicts', async () => {
    const { store, svc } = mk();
    (store.findCue as jest.Mock)
      .mockResolvedValueOnce(cue('UNDER_REVIEW', null))
      .mockResolvedValueOnce(cue('CONFIRMED_BY_HUMAN', 'other'));
    (store.applyTransition as jest.Mock).mockResolvedValue(false);
    await expect(
      svc.reviewCue(scope, 'rev', 'c1', 'CONFIRM' as never, now),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('reopenAfterContest handles missing, conflict and success', async () => {
    const { store, svc } = mk();
    (store.findCue as jest.Mock).mockResolvedValueOnce(null);
    await expect(svc.reopenAfterContest(scope, 'c1')).rejects.toMatchObject({
      response: { code: 'SUPPORT_CUE.NOT_FOUND' },
    });
    (store.findCue as jest.Mock).mockResolvedValue(cue('CONFIRMED_BY_HUMAN'));
    (store.applyTransition as jest.Mock).mockResolvedValueOnce(false);
    await expect(svc.reopenAfterContest(scope, 'c1')).rejects.toMatchObject({
      response: { code: 'SUPPORT_CUE.STATE_CONFLICT' },
    });
    await expect(svc.reopenAfterContest(scope, 'c1')).resolves.toBe(
      'UNDER_REVIEW',
    );
    expect(store.applyTransition).toHaveBeenLastCalledWith(
      scope,
      'c1',
      'CONFIRMED_BY_HUMAN',
      'UNDER_REVIEW',
      'rev',
    );
  });

  it('listReviewQueue validates limit, reviewer, and pages', async () => {
    const { store, svc } = mk();
    await expect(
      svc.listReviewQueue(scope, 'rev', null, 0),
    ).rejects.toMatchObject({
      response: { code: 'SUPPORT_CUE.PAGE.LIMIT_INVALID' },
    });
    await expect(
      svc.listReviewQueue(scope, 'rev', null, 101),
    ).rejects.toMatchObject({
      response: { code: 'SUPPORT_CUE.PAGE.LIMIT_INVALID' },
    });
    (store.isReviewerForLeaf as jest.Mock).mockResolvedValueOnce(false);
    await expect(
      svc.listReviewQueue(scope, 'x', null, 1),
    ).rejects.toMatchObject({ response: { code: 'SUPPORT_CUE.NOT_FOUND' } });
    (store.findReviewQueue as jest.Mock).mockResolvedValue([
      cue('SUGGESTED'),
      { ...cue('SUGGESTED'), id: 'c2' },
    ]);
    const page = await svc.listReviewQueue(scope, 'rev', null, 1);
    expect(store.findReviewQueue).toHaveBeenCalledWith(scope, null, 2);
    expect(page.rows).toHaveLength(1);
    expect(page.nextCursor).toBe('c1');
    expect(page.totalOpen).toBe(7);
  });
});
