import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { SupportCuesPrismaStore } from './support-cues-prisma.store';

const scope = { tenantId: 'tenant-1', organizationId: 'school-1' };

const cueRow = {
  id: 'cue-1',
  student_id: 'stu-1',
  reason_codes: ['attendance'],
  sources: ['attendance', 3, null],
  missing_sources: { not: 'a list' },
  limits: 'advisory only',
  state: 'SUGGESTED',
  reviewed_by: null,
  reviewed_at: null,
  intent_id: 'idem-test-1',
  source_value_id: 'val-1',
};

function p2002() {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

describe('SupportCuesPrismaStore', () => {
  it('inserts a cue and maps a unique intent to INTENT_ALREADY_RECORDED', async () => {
    const create = jest
      .fn()
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(p2002())
      .mockRejectedValueOnce(new Error('db down'));
    const store = new SupportCuesPrismaStore({
      support_cues: { create },
    } as never);
    const row = {
      id: 'cue-1',
      studentId: 'stu-1',
      reasonCodes: ['attendance'],
      sources: ['attendance'],
      missingSources: [],
      limits: 'advisory only',
      state: 'SUGGESTED' as const,
      reviewedBy: null,
      reviewedAt: null,
      intentId: undefined,
      sourceValueId: undefined,
    };
    await store.insertCue(scope, row);
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        intent_id: null,
        source_value_id: null,
      }),
    });
    await expect(store.insertCue(scope, row)).rejects.toThrow(
      'INTENT_ALREADY_RECORDED',
    );
    await expect(store.insertCue(scope, row)).rejects.toThrow('db down');
  });

  it('maps cue rows and returns null when the leaf misses', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(cueRow)
      .mockResolvedValueOnce(null);
    const store = new SupportCuesPrismaStore({
      support_cues: { findFirst },
    } as never);
    const mapped = await store.findCue(scope, 'cue-1');
    expect(mapped).toMatchObject({
      sources: ['attendance'],
      missingSources: [],
      studentId: 'stu-1',
    });
    await expect(store.findByIntent(scope, 'idem-test-1')).resolves.toBeNull();
  });

  it('reads indicator completeness lists and misses the value', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({
        student_id: 'stu-1',
        completeness: { present: ['a', 1], missing: 'nope', stale: ['b'] },
      })
      .mockResolvedValueOnce(null);
    const store = new SupportCuesPrismaStore({
      participation_indicator_values: { findFirst },
    } as never);
    await expect(store.findIndicatorValue(scope, 'val-1')).resolves.toEqual({
      studentId: 'stu-1',
      completeness: { present: ['a'], missing: [], stale: ['b'] },
    });
    await expect(
      store.findIndicatorValue(scope, 'missing'),
    ).resolves.toBeNull();
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: 'missing',
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
      },
      select: { student_id: true, completeness: true },
    });
  });

  it('pages the open queue with and without a cursor and counts open cues', async () => {
    const findMany = jest.fn().mockResolvedValue([cueRow]);
    const count = jest.fn().mockResolvedValue(3);
    const store = new SupportCuesPrismaStore({
      support_cues: { findMany, count },
    } as never);
    const page = await store.findReviewQueue(scope, 'cue-0', 10);
    expect(page[0].id).toBe('cue-1');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: { gt: 'cue-0' },
          state: { in: ['SUGGESTED', 'UNDER_REVIEW'] },
        }),
      }),
    );
    await store.findReviewQueue(scope, null, 5);
    expect(findMany.mock.calls[1][0].where.id).toBeUndefined();
    await expect(store.countOpen(scope)).resolves.toBe(3);
  });

  it('maps a review by intent and misses it', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({
        cue_id: 'cue-1',
        reviewer_id: 'rev-1',
        intent_id: 'idem-test-1',
        outcome: 'CONFIRM',
        note: 'noted',
        request_digest: 'digest',
        to_state: 'CONFIRMED_BY_HUMAN',
        created_at: new Date('2026-03-01T00:00:00Z'),
      })
      .mockResolvedValueOnce(null);
    const store = new SupportCuesPrismaStore({
      support_cue_reviews: { findFirst },
    } as never);
    await expect(
      store.findReviewByIntent(scope, 'idem-test-1'),
    ).resolves.toMatchObject({
      cueId: 'cue-1',
      outcome: 'CONFIRM',
    });
    await expect(store.findReviewByIntent(scope, 'other')).resolves.toBeNull();
  });

  it('compare-and-sets, writes the review and audit, and handles races', async () => {
    const reviewedAt = new Date('2026-03-02T00:00:00Z');
    const review = {
      intentId: 'idem-test-1',
      outcome: 'CONFIRM' as const,
      note: 'ok',
      requestDigest: 'digest',
      reviewedAt,
    };
    const updateMany = jest
      .fn()
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValue({ count: 1 });
    const reviewsCreate = jest.fn();
    const auditCreate = jest.fn();
    const tx = {
      support_cues: { updateMany },
      support_cue_reviews: { create: reviewsCreate },
      ...auditFactsFake(),
      audit_logs: { create: auditCreate },
    };
    const $transaction = jest.fn(async (fn: (t: typeof tx) => unknown) =>
      fn(tx),
    );
    const store = new SupportCuesPrismaStore({ $transaction } as never);

    await expect(
      store.applyTransition(
        scope,
        'cue-1',
        'SUGGESTED',
        'UNDER_REVIEW',
        'rev-1',
        review,
      ),
    ).resolves.toBe(false);
    expect(reviewsCreate).not.toHaveBeenCalled();

    await expect(
      store.applyTransition(
        scope,
        'cue-1',
        'SUGGESTED',
        'CONFIRMED_BY_HUMAN',
        'rev-1',
        review,
      ),
    ).resolves.toBe(true);
    expect(reviewsCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        intent_id: 'idem-test-1',
        from_state: 'SUGGESTED',
      }),
    });
    expect(auditCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        changes: expect.objectContaining({
          outcome: 'CONFIRM',
          intent_id: 'idem-test-1',
        }),
      }),
    });

    await store.applyTransition(
      scope,
      'cue-1',
      'SUGGESTED',
      'UNDER_REVIEW',
      'rev-1',
    );
    expect(auditCreate).toHaveBeenLastCalledWith({
      data: expect.objectContaining({
        changes: { from: 'SUGGESTED', to: 'UNDER_REVIEW' },
      }),
    });
    expect(updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ reviewed_at: expect.any(Date) }),
      }),
    );

    await store.applyTransition(
      scope,
      'cue-1',
      'SUGGESTED',
      'UNDER_REVIEW',
      null,
    );
    expect(updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          reviewed_by: null,
          reviewed_at: undefined,
        }),
      }),
    );

    $transaction.mockRejectedValueOnce(p2002());
    await expect(
      store.applyTransition(
        scope,
        'cue-1',
        'SUGGESTED',
        'UNDER_REVIEW',
        'rev-1',
        review,
      ),
    ).rejects.toThrow('INTENT_ALREADY_RECORDED');
    $transaction.mockRejectedValueOnce(p2002());
    await expect(
      store.applyTransition(
        scope,
        'cue-1',
        'SUGGESTED',
        'UNDER_REVIEW',
        'rev-1',
      ),
    ).rejects.toThrow(Prisma.PrismaClientKnownRequestError);
    $transaction.mockRejectedValueOnce(new Error('db down'));
    await expect(
      store.applyTransition(
        scope,
        'cue-1',
        'SUGGESTED',
        'UNDER_REVIEW',
        'rev-1',
        review,
      ),
    ).rejects.toThrow('db down');
  });
});
