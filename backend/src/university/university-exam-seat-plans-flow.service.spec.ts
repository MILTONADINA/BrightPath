import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { UniversityExamSeatPlansService } from './university-exam-seat-plans.service';
import { universityTestContext } from './university-test-context.spec-helper';
import { proposeSeatPlanTx } from './university-exam-seat-plan-propose.helper';
import { publishSeatPlanTx } from './university-exam-seat-plan-publish.helper';

jest.mock('./university-exam-seat-plan-propose.helper', () => ({
  proposeSeatPlanTx: jest.fn(),
}));
jest.mock('./university-exam-seat-plan-publish.helper', () => ({
  publishSeatPlanTx: jest.fn(),
}));

describe('UniversityExamSeatPlansService reads, replays and races', () => {
  const T = 'tenant-1';
  const ctx = universityTestContext(T, 'actor-1');
  const scoped = universityTestContext(T, 'actor-1', 'hod', 'org-1');
  const prisma = {
    $transaction: jest.fn(),
    university_exam_seat_plans: { findFirst: jest.fn(), findMany: jest.fn() },
    university_exam_seat_plan_items: { findMany: jest.fn() },
    university_exam_timetable: { findFirst: jest.fn() },
  };
  const service = new UniversityExamSeatPlansService(
    prisma as unknown as PrismaService,
  );
  const p2002 = Object.assign(new Error('dup'), { code: 'P2002' });
  const dto = { intent_id: 'i-1', invigilators_required: 2 };
  const slot = {
    id: 's-1',
    exam_period_id: 'ep',
    exam_venue_id: 'v',
    published_at: new Date(),
  };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
  });

  it('refuses every operation for a school-scoped actor', async () => {
    await expect(service.listPlans(scoped, 's-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.getPlan(scoped, 's-1', 'p')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.university_exam_seat_plans.findMany).not.toHaveBeenCalled();
  });

  it('lists plans of a tenant slot newest first, bounded', async () => {
    prisma.university_exam_timetable.findFirst.mockResolvedValue(slot);
    prisma.university_exam_seat_plans.findMany.mockResolvedValue([{ id: 'p' }]);
    await expect(service.listPlans(ctx, 's-1')).resolves.toEqual([{ id: 'p' }]);
    expect(prisma.university_exam_seat_plans.findMany).toHaveBeenCalledWith({
      where: { tenant_id: T, timetable_id: 's-1' },
      orderBy: { plan_version: 'desc' },
      take: 100,
    });
  });

  it('404s listing a slot of another tenant', async () => {
    prisma.university_exam_timetable.findFirst.mockResolvedValue(null);
    await expect(service.listPlans(ctx, 's-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('returns a plan with its tenant-scoped items', async () => {
    prisma.university_exam_seat_plans.findFirst.mockResolvedValue({ id: 'p' });
    prisma.university_exam_seat_plan_items.findMany.mockResolvedValue([
      { seat: 'A1' },
    ]);
    await expect(service.getPlan(ctx, 's-1', 'p')).resolves.toEqual({
      id: 'p',
      items: [{ seat: 'A1' }],
    });
    expect(
      prisma.university_exam_seat_plan_items.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: T, plan_id: 'p' } }),
    );
  });

  it('404s a plan that is not on the slot', async () => {
    prisma.university_exam_seat_plans.findFirst.mockResolvedValue(null);
    await expect(service.getPlan(ctx, 's-1', 'p')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('replays the same proposal and refuses a reused intent', async () => {
    const existing = { id: 'p', timetable_id: 's-1', invigilators_required: 2 };
    prisma.university_exam_seat_plans.findFirst.mockResolvedValueOnce(existing);
    await expect(service.proposePlan(ctx, 's-1', dto as never)).resolves.toBe(
      existing,
    );
    prisma.university_exam_seat_plans.findFirst.mockResolvedValueOnce({
      ...existing,
      timetable_id: 's-2',
    });
    await expect(service.proposePlan(ctx, 's-1', dto as never)).rejects.toThrow(
      'already used',
    );
    prisma.university_exam_seat_plans.findFirst.mockResolvedValueOnce({
      ...existing,
      invigilators_required: 3,
    });
    await expect(service.proposePlan(ctx, 's-1', dto as never)).rejects.toThrow(
      'already used',
    );
    expect(proposeSeatPlanTx).not.toHaveBeenCalled();
  });

  it('returns the race winner, else conflicts, after a unique violation', async () => {
    const winner = { id: 'w', timetable_id: 's-1', invigilators_required: 2 };
    (proposeSeatPlanTx as jest.Mock).mockRejectedValue(p2002);
    prisma.university_exam_seat_plans.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    await expect(service.proposePlan(ctx, 's-1', dto as never)).resolves.toBe(
      winner,
    );
    prisma.university_exam_seat_plans.findFirst.mockResolvedValue(null);
    await expect(service.proposePlan(ctx, 's-1', dto as never)).rejects.toThrow(
      'concurrent proposal',
    );
  });

  it('rethrows a non-unique proposal failure', async () => {
    const boom = new Error('x');
    (proposeSeatPlanTx as jest.Mock).mockRejectedValue(boom);
    prisma.university_exam_seat_plans.findFirst.mockResolvedValue(null);
    await expect(service.proposePlan(ctx, 's-1', dto as never)).rejects.toBe(
      boom,
    );
  });

  describe('publishPlan', () => {
    const plan = {
      id: 'p',
      plan_version: 2,
      status: 'proposed',
      publish_intent_id: null,
    };

    it('replays a publication with the same intent', async () => {
      prisma.university_exam_seat_plans.findFirst.mockResolvedValue({
        ...plan,
        status: 'published',
        publish_intent_id: 'i-1',
      });
      await expect(
        service.publishPlan(ctx, 's-1', 'p', dto as never),
      ).resolves.toEqual({
        id: 'p',
        plan_version: 2,
        status: 'published',
        replayed: true,
      });
    });

    it('refuses a plan that is no longer proposed', async () => {
      prisma.university_exam_seat_plans.findFirst.mockResolvedValue({
        ...plan,
        status: 'published',
        publish_intent_id: 'other',
      });
      await expect(
        service.publishPlan(ctx, 's-1', 'p', dto as never),
      ).rejects.toThrow('Plan is published');
    });

    it('refuses an unpublished or venue-less slot', async () => {
      prisma.university_exam_seat_plans.findFirst.mockResolvedValue(plan);
      prisma.university_exam_timetable.findFirst.mockResolvedValueOnce({
        ...slot,
        published_at: null,
      });
      await expect(
        service.publishPlan(ctx, 's-1', 'p', dto as never),
      ).rejects.toThrow('not published with a venue');
      prisma.university_exam_timetable.findFirst.mockResolvedValueOnce({
        ...slot,
        exam_venue_id: null,
      });
      await expect(
        service.publishPlan(ctx, 's-1', 'p', dto as never),
      ).rejects.toThrow(ConflictException);
    });

    it('publishes through the transaction with the slot venue', async () => {
      prisma.university_exam_seat_plans.findFirst.mockResolvedValue(plan);
      prisma.university_exam_timetable.findFirst.mockResolvedValue(slot);
      (publishSeatPlanTx as jest.Mock).mockResolvedValue({
        status: 'published',
      });
      await expect(
        service.publishPlan(ctx, 's-1', 'p', dto as never),
      ).resolves.toEqual({
        status: 'published',
      });
      expect(publishSeatPlanTx).toHaveBeenCalledWith(prisma, {
        tenantId: T,
        userId: 'actor-1',
        intentId: 'i-1',
        plan,
        slot: { timetable_id: 's-1', exam_period_id: 'ep', exam_venue_id: 'v' },
      });
    });

    it('maps a unique race to a conflict and rethrows others', async () => {
      prisma.university_exam_seat_plans.findFirst.mockResolvedValue(plan);
      prisma.university_exam_timetable.findFirst.mockResolvedValue(slot);
      (publishSeatPlanTx as jest.Mock).mockRejectedValueOnce(p2002);
      await expect(
        service.publishPlan(ctx, 's-1', 'p', dto as never),
      ).rejects.toThrow('changed concurrently');
      const boom = new Error('x');
      (publishSeatPlanTx as jest.Mock).mockRejectedValueOnce(boom);
      await expect(
        service.publishPlan(ctx, 's-1', 'p', dto as never),
      ).rejects.toBe(boom);
    });
  });
});
