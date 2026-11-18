import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityExamViewsService } from './university-exam-views.service';
import { UniversityExamResultDecisionsService } from './university-exam-result-decisions.service';
import { SandboxResearchReminderProvider } from './research-reminder-provider';

const ctx = universityTestContext('t1', 'u1');
const INTENT = '33333333-3333-4333-8333-333333333333';
const P2002 = Object.assign(new Error('dup'), { code: 'P2002' });

describe('exam view cache policy: replay and race', () => {
  const dto = {
    intent_id: INTENT,
    view_key: 'timetable',
    expected_version: 0,
    cache_enabled: true,
    max_stale_seconds: 60,
    max_exposure_seconds: 600,
  } as never as Parameters<UniversityExamViewsService['recordPolicy']>[1];
  const model = { findFirst: jest.fn(), create: jest.fn() };
  const prisma = {
    university_exam_view_cache_policies: model,
    $transaction: jest.fn(),
  };
  const service = new UniversityExamViewsService(
    prisma as unknown as PrismaService,
  );
  beforeEach(() => jest.resetAllMocks());

  it('replays an identical intent without writing', async () => {
    const existing = {
      view_key: 'timetable',
      cache_enabled: true,
      max_stale_seconds: 60,
      max_exposure_seconds: 600,
    };
    model.findFirst.mockResolvedValue(existing);
    await expect(service.recordPolicy(ctx, dto)).resolves.toBe(existing);
    expect(model.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't1', intent_id: INTENT },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    ['view key', { view_key: 'slips' }],
    ['cache flag', { cache_enabled: false }],
    ['staleness', { max_stale_seconds: 30 }],
    ['exposure', { max_exposure_seconds: 900 }],
  ])('refuses a reused intent with a different %s', async (_n, over) => {
    model.findFirst.mockResolvedValue({
      view_key: 'timetable',
      cache_enabled: true,
      max_stale_seconds: 60,
      max_exposure_seconds: 600,
      ...over,
    });
    await expect(service.recordPolicy(ctx, dto)).rejects.toThrow(
      'already used for another view cache policy',
    );
  });

  it('maps a concurrent write to a version conflict and rethrows other failures', async () => {
    model.findFirst.mockResolvedValue(null);
    prisma.$transaction.mockRejectedValueOnce(P2002);
    await expect(service.recordPolicy(ctx, dto)).rejects.toThrow(
      'View cache policy changed',
    );
    const boom = new Error('down');
    prisma.$transaction.mockRejectedValueOnce(boom);
    await expect(service.recordPolicy(ctx, dto)).rejects.toBe(boom);
  });
});

describe('exam result decisions: replay, not found and race', () => {
  const dto = {
    intent_id: INTENT,
    decision_kind: 'retake',
    reason: ' r ',
    notice_ref: 'n',
  } as never as Parameters<
    UniversityExamResultDecisionsService['recordDecision']
  >[2];
  const prisma = {
    university_exam_result_decisions: { findFirst: jest.fn() },
    university_exam_result_versions: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  const service = new UniversityExamResultDecisionsService(
    prisma as unknown as PrismaService,
  );
  beforeEach(() => jest.resetAllMocks());

  it('replays a committed decision by tenant and intent', async () => {
    const committed = { id: 'd1' };
    prisma.university_exam_result_decisions.findFirst.mockResolvedValue(
      committed,
    );
    await expect(service.recordDecision(ctx, 'v1', dto)).resolves.toBe(
      committed,
    );
    expect(
      prisma.university_exam_result_versions.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('refuses a version outside the tenant', async () => {
    prisma.university_exam_result_decisions.findFirst.mockResolvedValue(null);
    prisma.university_exam_result_versions.findFirst.mockResolvedValue(null);
    await expect(service.recordDecision(ctx, 'v1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(
      prisma.university_exam_result_versions.findFirst,
    ).toHaveBeenCalledWith({
      where: { id: 'v1', tenant_id: 't1' },
      select: { id: true, registration_id: true },
    });
  });

  it('maps a concurrent duplicate to STATE_CONFLICT and rethrows other failures', async () => {
    prisma.university_exam_result_decisions.findFirst.mockResolvedValue(null);
    prisma.university_exam_result_versions.findFirst
      .mockResolvedValueOnce({ id: 'v1', registration_id: 'r1' })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'v1', registration_id: 'r1' })
      .mockResolvedValueOnce(null);
    prisma.$transaction.mockRejectedValueOnce(P2002);
    await expect(service.recordDecision(ctx, 'v1', dto)).rejects.toMatchObject({
      response: expect.objectContaining({ code: ErrorCode.STATE_CONFLICT }),
    });
    const boom = new Error('down');
    prisma.$transaction.mockRejectedValueOnce(boom);
    await expect(service.recordDecision(ctx, 'v1', dto)).rejects.toBe(boom);
  });
});

describe('sandbox research reminder provider', () => {
  it('accepts every reminder without any network effect', async () => {
    await expect(new SandboxResearchReminderProvider().send()).resolves.toBe(
      'delivered',
    );
  });
});
