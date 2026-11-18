import { ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityExamEligibilityService } from './university-exam-eligibility.service';

/** Exam restrictions: intent replay, lost races, missing rows and appeal races. */
describe('exam eligibility restrictions: replay, race and not-found paths', () => {
  const ctx = universityTestContext('t1', 'u1');
  const INTENT = '22222222-2222-4222-8222-222222222222';
  const dto = {
    intent_id: INTENT,
    scope: 'all_sittings',
    notice_text: ' n ',
    approval_ref: ' a ',
  } as never;
  const appeal = { intent_id: INTENT, appeal_reason: ' why ' } as never;
  const P2002 = Object.assign(new Error('dup'), { code: 'P2002' });
  let prisma: Record<string, any>;
  let service: UniversityExamEligibilityService;

  beforeEach(() => {
    prisma = {
      university_exam_registrations: { findFirst: jest.fn() },
      university_exam_restrictions: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        updateMany: jest.fn(),
      },
      university_exam_eligibility_policy_versions: { findFirst: jest.fn() },
      $transaction: jest.fn(),
    };
    service = new UniversityExamEligibilityService(
      prisma as unknown as PrismaService,
    );
  });

  it('replays a committed intent for the same registration without writing', async () => {
    const committed = { id: 'r1', registration_id: 'reg-1' };
    prisma.university_exam_restrictions.findFirst.mockResolvedValue(committed);
    await expect(service.recordRestriction(ctx, 'reg-1', dto)).resolves.toBe(
      committed,
    );
    await expect(service.recordRestriction(ctx, 'reg-2', dto)).rejects.toThrow(
      'already used for another exam restriction',
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.university_exam_restrictions.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't1', intent_id: INTENT },
    });
  });

  it('resolves a lost race to the winner and rethrows when there is none', async () => {
    const winner = { id: 'r1', registration_id: 'reg-1' };
    prisma.university_exam_restrictions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: 'reg-1',
    });
    prisma.$transaction.mockRejectedValueOnce(P2002);
    await expect(service.recordRestriction(ctx, 'reg-1', dto)).resolves.toBe(
      winner,
    );

    prisma.university_exam_restrictions.findFirst.mockResolvedValue(null);
    prisma.$transaction.mockRejectedValueOnce(P2002);
    await expect(service.recordRestriction(ctx, 'reg-1', dto)).rejects.toBe(
      P2002,
    );
  });

  it('appeal: not found in tenant, same-intent replay, and a racing state change', async () => {
    prisma.university_exam_restrictions.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.appealRestriction(ctx, 'r1', appeal),
    ).rejects.toBeInstanceOf(NotFoundException);

    const replayed = { id: 'r1', appeal_intent_id: INTENT };
    prisma.university_exam_restrictions.findFirst.mockResolvedValueOnce(
      replayed,
    );
    await expect(service.appealRestriction(ctx, 'r1', appeal)).resolves.toBe(
      replayed,
    );
    expect(
      prisma.university_exam_restrictions.updateMany,
    ).not.toHaveBeenCalled();

    prisma.university_exam_restrictions.findFirst.mockResolvedValueOnce({
      id: 'r1',
      appeal_intent_id: null,
      restriction_status: 'in_effect',
    });
    prisma.university_exam_restrictions.updateMany.mockResolvedValue({
      count: 0,
    });
    const error = await service
      .appealRestriction(ctx, 'r1', appeal)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictException);
    expect((error as Error).message).toMatch(/changed before the appeal/);
    expect(prisma.university_exam_restrictions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'r1', tenant_id: 't1', restriction_status: 'in_effect' },
      }),
    );
  });

  it('evaluate refuses a registration outside the tenant before reading policy', async () => {
    prisma.university_exam_registrations.findFirst.mockResolvedValue(null);
    await expect(service.evaluate(ctx, 'reg-x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(
      prisma.university_exam_eligibility_policy_versions.findFirst,
    ).not.toHaveBeenCalled();
  });
});
