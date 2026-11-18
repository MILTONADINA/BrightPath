import { ConflictException, NotFoundException } from '@nestjs/common';
import { ParticipationContestsController } from './participation-contests.controller';
import { ParticipationContestsService } from './participation-contests.service';
import { scopedRiskStudentNames } from './analytics-risk-scope.helper';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000a3';
const OTHER = '00000000-0000-4000-8000-0000000000a9';
const mockCtx = jest.fn();
jest.mock('./analytics-capability-context.helper', () => ({
  capabilityAccessContext: (...a: unknown[]) => mockCtx(...a),
}));

describe('ParticipationContestsController.review', () => {
  const prisma = { participation_contests: { findFirst: jest.fn() } };
  const contests = { reviewContest: jest.fn() };
  const c = new ParticipationContestsController(contests as any, prisma as any);
  const ctx = (ids: string[]) => ({
    tenantId: TENANT,
    userId: 'u1',
    organizationScope: {
      tenantId: TENANT,
      tenantWide: false,
      organizationIds: ids,
    },
  });
  beforeEach(() => jest.clearAllMocks());

  it('404s when the contest is not in the caller tenant', async () => {
    mockCtx.mockReturnValue(ctx([SCHOOL]));
    prisma.participation_contests.findFirst.mockResolvedValue(null);
    await expect(
      c.review('cid', { outcome: 'UPHELD' } as any, {} as any),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.participation_contests.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'cid', tenant_id: TENANT } }),
    );
  });

  it('refuses a contest in a school outside the caller scope', async () => {
    mockCtx.mockReturnValue(ctx([SCHOOL]));
    prisma.participation_contests.findFirst.mockResolvedValue({
      organization_id: OTHER,
    });
    await expect(
      c.review('cid', { outcome: 'UPHELD' } as any, {} as any),
    ).rejects.toBeDefined();
    expect(contests.reviewContest).not.toHaveBeenCalled();
  });

  it('reviews with the contest school as the scope', async () => {
    mockCtx.mockReturnValue(ctx([SCHOOL]));
    prisma.participation_contests.findFirst.mockResolvedValue({
      organization_id: SCHOOL,
    });
    contests.reviewContest.mockResolvedValue({ state: 'REVIEWED' });
    await expect(
      c.review('cid', { outcome: 'UPHELD' } as any, {} as any),
    ).resolves.toEqual({ state: 'REVIEWED' });
    expect(contests.reviewContest).toHaveBeenCalledWith(
      { tenantId: TENANT, organizationId: SCHOOL },
      'u1',
      'cid',
      'UPHELD',
    );
  });
});

describe('ParticipationContestsService edge paths', () => {
  const scope: any = { tenantId: TENANT, organizationId: SCHOOL };
  const input = {
    valueId: 'v1',
    reason: 'The value looks wrong to me',
    intentId: 'i1',
  };
  const store = (over: Record<string, unknown> = {}): any => ({
    findByIntent: jest.fn().mockResolvedValue(null),
    findValueStudent: jest.fn().mockResolvedValue('s1'),
    canRaiseFor: jest.fn().mockResolvedValue(true),
    findOpenContestForValue: jest.fn().mockResolvedValue(null),
    insertContest: jest.fn().mockResolvedValue(undefined),
    isReviewerForLeaf: jest.fn().mockResolvedValue(true),
    findContest: jest.fn(),
    applyReview: jest.fn(),
    ...over,
  });

  it('returns the racing winner when the intent unique constraint fires', async () => {
    const s = store({
      insertContest: jest
        .fn()
        .mockRejectedValue(new Error('INTENT_ALREADY_RECORDED')),
    });
    s.findByIntent
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'won', valueId: 'v1' });
    await expect(
      new ParticipationContestsService(s).raiseContest(scope, 'a', input),
    ).resolves.toEqual({ contestId: 'won' });
  });

  it('rethrows when the race winner cannot be found or the error differs', async () => {
    const err = new Error('INTENT_ALREADY_RECORDED');
    const s = store({ insertContest: jest.fn().mockRejectedValue(err) });
    await expect(
      new ParticipationContestsService(s).raiseContest(scope, 'a', input),
    ).rejects.toBe(err);
    const other = new Error('boom');
    const s2 = store({ insertContest: jest.fn().mockRejectedValue(other) });
    await expect(
      new ParticipationContestsService(s2).raiseContest(scope, 'a', input),
    ).rejects.toBe(other);
    const s3 = store({ insertContest: jest.fn().mockRejectedValue('str') });
    await expect(
      new ParticipationContestsService(s3).raiseContest(scope, 'a', input),
    ).rejects.toBe('str');
  });

  it('review 404s a missing contest and 409s a lost compare-and-set', async () => {
    const s = store({ findContest: jest.fn().mockResolvedValue(null) });
    await expect(
      new ParticipationContestsService(s).reviewContest(
        scope,
        'a',
        'c',
        'UPHELD' as any,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    const s2 = store({
      findContest: jest.fn().mockResolvedValue({ state: 'OPEN' }),
      applyReview: jest.fn().mockResolvedValue(false),
    });
    await expect(
      new ParticipationContestsService(s2).reviewContest(
        scope,
        'a',
        'c',
        'UPHELD' as any,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('scopedRiskStudentNames', () => {
  const prisma = { students: { findMany: jest.fn() } };
  beforeEach(() => jest.clearAllMocks());
  it('returns an empty map without querying when no ids', async () => {
    expect((await scopedRiskStudentNames(prisma as any, TENANT, [])).size).toBe(
      0,
    );
    expect(prisma.students.findMany).not.toHaveBeenCalled();
  });
  it('scopes to tenant and school ids and trims the names', async () => {
    prisma.students.findMany.mockResolvedValue([
      { id: 's1', first_name: 'Ada', last_name: '' },
    ]);
    const m = await scopedRiskStudentNames(
      prisma as any,
      TENANT,
      ['s1', 's1'],
      {
        organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
      } as any,
    );
    expect(m.get('s1')).toBe('Ada');
    expect(prisma.students.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      id: { in: ['s1'] },
      organization_id: { in: [SCHOOL] },
    });
  });
  it('omits the school predicate for tenant-wide callers', async () => {
    prisma.students.findMany.mockResolvedValue([]);
    await scopedRiskStudentNames(prisma as any, TENANT, ['s1'], {
      organizationScope: { tenantWide: true },
    } as any);
    expect(prisma.students.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      id: { in: ['s1'] },
    });
  });
});
