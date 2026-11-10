import { ConflictException, NotFoundException } from '@nestjs/common';
import { UniversityExamSeatPlansService } from './university-exam-seat-plans.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';
import {
  seatPlanDigest,
  seatReservationIntent,
} from './university-exam-seat-plan.helper';

describe('FR-015 deterministic seat and invigilator plans', () => {
  const TENANT = 'tenant-1';
  const SLOT = '00000000-0000-0000-0000-0000000000f1';
  const PERIOD = '00000000-0000-0000-0000-0000000000f2';
  const VENUE = '00000000-0000-0000-0000-0000000000f3';
  const REG_A = '00000000-0000-0000-0000-0000000000f4';
  const REG_B = '00000000-0000-0000-0000-0000000000f5';
  const STAFF_1 = '00000000-0000-0000-0000-0000000000f6';
  const STAFF_2 = '00000000-0000-0000-0000-0000000000f7';
  const PLAN_ID = '00000000-0000-0000-0000-0000000000f8';
  const OLD_PLAN_ID = '00000000-0000-0000-0000-0000000000f9';
  const PROPOSE_INTENT = '00000000-0000-0000-0000-0000000000e1';
  const PUBLISH_INTENT = '00000000-0000-0000-0000-0000000000e2';
  const context = universityTestContext(TENANT, 'officer-1');

  const digest = (capacity: number, required: number) =>
    seatPlanDigest(
      { capacity, candidateIds: [REG_A, REG_B], staffIds: [STAFF_1, STAFF_2] },
      required,
    );

  const proposedPlan = (overrides: Record<string, unknown> = {}) => ({
    id: PLAN_ID,
    tenant_id: TENANT,
    timetable_id: SLOT,
    plan_version: 1,
    status: 'proposed',
    input_digest: digest(2, 1),
    capacity: 2,
    invigilators_required: 1,
    intent_id: PROPOSE_INTENT,
    publish_intent_id: null,
    ...overrides,
  });

  const prisma = {
    $transaction: jest.fn(),
    security_audit_log: { create: jest.fn() },
    university_exam_timetable: { findFirst: jest.fn() },
    university_exam_venues: { findFirst: jest.fn() },
    university_exam_registrations: { findMany: jest.fn() },
    university_exam_invigilators: { findMany: jest.fn(), create: jest.fn() },
    university_exam_seat_plans: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    university_exam_seat_plan_items: {
      createMany: jest.fn(),
      findMany: jest.fn(),
    },
    university_exam_seat_reservations: {
      createMany: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
  let service: UniversityExamSeatPlansService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (fn: (tx: typeof prisma) => unknown) => fn(prisma),
    );
    prisma.university_exam_timetable.findFirst.mockResolvedValue({
      id: SLOT,
      exam_period_id: PERIOD,
      exam_venue_id: VENUE,
      published_at: new Date('2026-05-09T10:00:00.000Z'),
    });
    prisma.university_exam_venues.findFirst.mockResolvedValue({
      capacity: 2,
      is_active: true,
    });
    prisma.university_exam_registrations.findMany.mockResolvedValue([
      { id: REG_B },
      { id: REG_A },
    ]);
    prisma.university_exam_invigilators.findMany.mockResolvedValue([
      { staff_id: STAFF_2 },
      { staff_id: STAFF_1 },
    ]);
    prisma.university_exam_seat_plans.findFirst.mockResolvedValue(null);
    prisma.university_exam_seat_plans.findMany.mockResolvedValue([]);
    prisma.university_exam_seat_plans.create.mockResolvedValue(proposedPlan());
    prisma.university_exam_seat_plans.updateMany.mockResolvedValue({
      count: 1,
    });
    prisma.university_exam_seat_plan_items.findMany.mockResolvedValue([]);
    service = new UniversityExamSeatPlansService(prisma as PrismaService);
  });

  it('FR-015 proposal seats candidates in order and names invigilators without creating authority', async () => {
    await service.proposePlan(context, SLOT, {
      intent_id: PROPOSE_INTENT,
      invigilators_required: 1,
    });

    expect(prisma.university_exam_seat_plans.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        timetable_id: SLOT,
        plan_version: 1,
        status: 'proposed',
        input_digest: digest(2, 1),
        intent_id: PROPOSE_INTENT,
      }),
    });
    expect(
      prisma.university_exam_seat_plan_items.createMany,
    ).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          kind: 'seat',
          registration_id: REG_A,
          seat_number: 1,
        }),
        expect.objectContaining({
          kind: 'seat',
          registration_id: REG_B,
          seat_number: 2,
        }),
        expect.objectContaining({ kind: 'invigilator', staff_id: STAFF_1 }),
      ],
    });
    expect(prisma.university_exam_invigilators.create).not.toHaveBeenCalled();
  });

  it('FR-015 refuses a plan whose candidates exceed venue capacity and writes nothing', async () => {
    prisma.university_exam_venues.findFirst.mockResolvedValue({
      capacity: 1,
      is_active: true,
    });

    await expect(
      service.proposePlan(context, SLOT, {
        intent_id: PROPOSE_INTENT,
        invigilators_required: 1,
      }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.university_exam_seat_plans.create).not.toHaveBeenCalled();
  });

  it('FR-015 refuses a plan when the invigilator pool is smaller than required', async () => {
    await expect(
      service.proposePlan(context, SLOT, {
        intent_id: PROPOSE_INTENT,
        invigilators_required: 3,
      }),
    ).rejects.toThrow(/Not enough assigned invigilators/);
    expect(prisma.university_exam_seat_plans.create).not.toHaveBeenCalled();
  });

  it('FR-015 refuses a plan whose invigilator pool exceeds the 100-row pool read cap and writes nothing', async () => {
    prisma.university_exam_invigilators.findMany.mockResolvedValue(
      Array.from({ length: 101 }, (_, i) => ({
        staff_id: `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`,
      })),
    );

    await expect(
      service.proposePlan(context, SLOT, {
        intent_id: PROPOSE_INTENT,
        invigilators_required: 1,
      }),
    ).rejects.toThrow(/Invigilator pool is too large to plan safely/);
    expect(prisma.university_exam_invigilators.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 101 }),
    );
    expect(prisma.university_exam_seat_plans.create).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_seat_plan_items.createMany,
    ).not.toHaveBeenCalled();
  });

  it('FR-015 replays the original proposal for the same intent without a second version', async () => {
    prisma.university_exam_seat_plans.findFirst.mockImplementation(
      ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(where.intent_id ? proposedPlan() : null),
    );

    const replayed = await service.proposePlan(context, SLOT, {
      intent_id: PROPOSE_INTENT,
      invigilators_required: 1,
    });

    expect(replayed).toMatchObject({ id: PLAN_ID, plan_version: 1 });
    expect(prisma.university_exam_seat_plans.create).not.toHaveBeenCalled();
  });

  it('FR-015 publication writes exact seat reservations and audits the change in one transaction', async () => {
    prisma.university_exam_seat_plans.findFirst.mockImplementation(
      ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(where.id === PLAN_ID ? proposedPlan() : null),
    );

    const published = await service.publishPlan(context, SLOT, PLAN_ID, {
      intent_id: PUBLISH_INTENT,
    });

    expect(published).toMatchObject({
      id: PLAN_ID,
      status: 'published',
      seat_count: 2,
    });
    expect(
      prisma.university_exam_seat_reservations.createMany,
    ).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          tenant_id: TENANT,
          timetable_id: SLOT,
          registration_id: REG_A,
          seat_number: 1,
          intent_id: seatReservationIntent(PLAN_ID, REG_A),
        }),
        expect.objectContaining({
          registration_id: REG_B,
          seat_number: 2,
        }),
      ],
    });
    expect(prisma.security_audit_log.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        event_type: 'university.exam_seat_plan.published',
      }),
    });
  });

  it('FR-015 refuses publication when inputs changed after proposal and writes no seats', async () => {
    prisma.university_exam_seat_plans.findFirst.mockImplementation(
      ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          where.id === PLAN_ID
            ? proposedPlan({ input_digest: 'stale-digest-value' })
            : null,
        ),
    );

    await expect(
      service.publishPlan(context, SLOT, PLAN_ID, {
        intent_id: PUBLISH_INTENT,
      }),
    ).rejects.toThrow(/Plan inputs changed since proposal/);
    expect(
      prisma.university_exam_seat_reservations.createMany,
    ).not.toHaveBeenCalled();
    expect(prisma.university_exam_seat_plans.updateMany).not.toHaveBeenCalled();
  });

  it('FR-015 publication supersedes the prior plan, releasing only its own reservations and keeping its row', async () => {
    prisma.university_exam_seat_plans.findFirst.mockImplementation(
      ({ where }: { where: Record<string, unknown> }) => {
        if (where.id === PLAN_ID) return Promise.resolve(proposedPlan());
        if (where.status === 'published') {
          return Promise.resolve({ id: OLD_PLAN_ID });
        }
        return Promise.resolve(null);
      },
    );
    prisma.university_exam_seat_plan_items.findMany.mockResolvedValue([
      { registration_id: REG_A },
    ]);

    await service.publishPlan(context, SLOT, PLAN_ID, {
      intent_id: PUBLISH_INTENT,
    });

    expect(
      prisma.university_exam_seat_reservations.deleteMany,
    ).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        timetable_id: SLOT,
        intent_id: {
          in: [seatReservationIntent(OLD_PLAN_ID, REG_A)],
        },
      },
    });
    expect(prisma.university_exam_seat_plans.updateMany).toHaveBeenCalledWith({
      where: { id: OLD_PLAN_ID, tenant_id: TENANT },
      data: { status: 'superseded' },
    });
  });

  it('FR-015 a publication that loses a seat race reports a typed conflict', async () => {
    prisma.university_exam_seat_plans.findFirst.mockImplementation(
      ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(where.id === PLAN_ID ? proposedPlan() : null),
    );
    prisma.university_exam_seat_reservations.createMany.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );

    await expect(
      service.publishPlan(context, SLOT, PLAN_ID, {
        intent_id: PUBLISH_INTENT,
      }),
    ).rejects.toThrow(/re-read the plan/);
    expect(prisma.security_audit_log.create).not.toHaveBeenCalled();
  });

  it('FR-015 a second publisher of an already decided plan is refused, not republished', async () => {
    prisma.university_exam_seat_plans.findFirst.mockImplementation(
      ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          where.id === PLAN_ID
            ? proposedPlan({ status: 'published', publish_intent_id: 'other' })
            : null,
        ),
    );

    await expect(
      service.publishPlan(context, SLOT, PLAN_ID, {
        intent_id: PUBLISH_INTENT,
      }),
    ).rejects.toThrow(ConflictException);
    expect(
      prisma.university_exam_seat_reservations.createMany,
    ).not.toHaveBeenCalled();
  });

  it('FR-015 an unknown plan for the slot is not found and every plan read is tenant-bound', async () => {
    prisma.university_exam_seat_plans.findFirst.mockResolvedValue(null);

    await expect(
      service.publishPlan(context, SLOT, PLAN_ID, {
        intent_id: PUBLISH_INTENT,
      }),
    ).rejects.toThrow(NotFoundException);
    for (const [call] of prisma.university_exam_seat_plans.findFirst.mock
      .calls as [{ where: { tenant_id?: string } }][]) {
      expect(call.where.tenant_id).toBe(TENANT);
    }
  });
});
