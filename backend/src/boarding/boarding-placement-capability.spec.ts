import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { allocateBedAtomic } from './boarding-bed-allocation-write.helper';

/**
 * US-06.2 / FR-002 (BP-BOARDING-PLACE-001): a bed is assigned only by an actor
 * holding the BOARDING_PLACE capability for the dormitory, in its own school.
 * These cases drive the real placement write (allocateBedAtomic) through a
 * transaction double, so the capability gate runs before any placement is read
 * back or written.
 */
describe('US-06.2 / FR-002 BOARDING_PLACE capability (BP-BOARDING-PLACE-001)', () => {
  const TENANT = 'tenant-1';
  const ACTOR = '40000000-0000-4000-8000-0000000000c1';
  const SCHOOL = 'school-a';
  const ROOM_ROW = {
    id: 'r1',
    dormitory_id: 'd1',
    organization_id: SCHOOL,
  };
  const ROOM = {
    id: 'r1',
    dormitory_id: 'd1',
    capacity: 4,
    is_active: true,
    dormitories: { gender_restriction: null, organization_id: SCHOOL },
  };
  const input = (scope = { tenantWide: false, organizationIds: [SCHOOL] }) => ({
    studentId: 's1',
    roomId: 'r1',
    bedNumber: '1',
    startDate: new Date('2026-01-15'),
    tenantId: TENANT,
    organizationScope: scope,
    placementReason: 'House placement',
    safeguardingReviewNote: null,
    intentId: 'intent-placement-capability-01',
    actorId: ACTOR,
  });

  function makeDouble(grant: { id: string } | null) {
    const bed_allocations = {
      findFirst: jest.fn(async () => null),
      count: jest.fn(async () => 0),
      create: jest.fn(async () => ({ id: 'a1' })),
    };
    const boarding_placement_assignments = {
      findFirst: jest.fn(async () => grant),
    };
    const tx = {
      $queryRaw: jest.fn(async () => [ROOM_ROW]),
      dormitory_rooms: { findFirst: jest.fn(async () => ROOM) },
      students: {
        findFirst: jest.fn(async () => ({
          gender: null,
          organization_id: SCHOOL,
        })),
      },
      boarding_placement_policy_versions: {
        findFirst: jest.fn(async () => ({
          version: 1,
          inclusive_placement_review: false,
          safeguarding_review_required: false,
        })),
      },
      boarding_placement_assignments,
      bed_allocations,
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    return { prisma, tx, bed_allocations, boarding_placement_assignments };
  }

  it('US-06.2 / FR-002 BP-BOARDING-PLACE-001: a role without the BOARDING_PLACE grant is refused and writes no bed', async () => {
    const fake = makeDouble(null);

    const err = await allocateBedAtomic(fake.prisma as never, input(), {
      id: 'y1',
    }).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ForbiddenException);
    expect((err as ForbiddenException).getResponse()).toEqual(
      expect.objectContaining({ code: 'BOARDING_CAPABILITY_REQUIRED' }),
    );
    expect(fake.bed_allocations.create).not.toHaveBeenCalled();
    expect(fake.bed_allocations.findFirst).not.toHaveBeenCalled();
  });

  it('US-06.2 / FR-002 BP-BOARDING-PLACE-001: the grant is read for this tenant, dormitory, dormitory school, actor and capability only', async () => {
    const fake = makeDouble({ id: 'g1' });

    await allocateBedAtomic(fake.prisma as never, input(), { id: 'y1' });

    expect(fake.boarding_placement_assignments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          dormitory_id: 'd1',
          organization_id: SCHOOL,
          staff_user_id: ACTOR,
          capability: 'BOARDING_PLACE',
          revoked_at: null,
          granted_at: { lte: expect.any(Date) },
          OR: [
            { effective_to: null },
            { effective_to: { gt: expect.any(Date) } },
          ],
          endings: { none: { effective_at: { lte: expect.any(Date) } } },
        },
      }),
    );
    expect(fake.bed_allocations.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        dormitory_id: 'd1',
        allocated_by: ACTOR,
        placement_policy_version: 1,
      }),
    });
  });

  it('US-06.2 / FR-002 BP-BOARDING-PLACE-001: a grant does not reach a school outside the actor scope', async () => {
    const fake = makeDouble({ id: 'g1' });

    const err = await allocateBedAtomic(
      fake.prisma as never,
      input({ tenantWide: false, organizationIds: ['school-b'] }),
      { id: 'y1' },
    ).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ForbiddenException);
    expect(
      fake.boarding_placement_assignments.findFirst,
    ).not.toHaveBeenCalled();
    expect(fake.bed_allocations.create).not.toHaveBeenCalled();
  });

  it('refuses a missing room, an inactive room, a missing student and an occupied learner', async () => {
    const missing = makeDouble({ id: 'g1' });
    missing.tx.$queryRaw.mockResolvedValueOnce([]);
    await expect(
      allocateBedAtomic(missing.prisma as never, input(), { id: 'y1' }),
    ).rejects.toBeInstanceOf(NotFoundException);

    const inactive = makeDouble({ id: 'g1' });
    inactive.tx.dormitory_rooms.findFirst.mockResolvedValue({
      ...ROOM,
      is_active: false,
    });
    await expect(
      allocateBedAtomic(inactive.prisma as never, input(), { id: 'y1' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const noStudent = makeDouble({ id: 'g1' });
    noStudent.tx.students.findFirst.mockResolvedValue(null);
    await expect(
      allocateBedAtomic(noStudent.prisma as never, input(), { id: 'y1' }),
    ).rejects.toBeInstanceOf(NotFoundException);

    const occupied = makeDouble({ id: 'g1' });
    occupied.bed_allocations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'already' });
    const err = await allocateBedAtomic(occupied.prisma as never, input(), {
      id: 'y1',
    }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect((err as BadRequestException).getResponse()).toMatchObject({
      code: 'NOT_ELIGIBLE',
    });
  });

  it('replays a matching intent and conflicts when a racing intent payload differs', async () => {
    const fake = makeDouble({ id: 'g1' });
    let stored: { effect_digest?: string } | null = null;
    fake.bed_allocations.create.mockImplementation(async ({ data }) => {
      stored = { id: 'a1', ...data };
      return stored;
    });
    const first = await allocateBedAtomic(fake.prisma as never, input(), {
      id: 'y1',
    });
    fake.bed_allocations.findFirst.mockImplementation(async () => stored);
    const replay = await allocateBedAtomic(fake.prisma as never, input(), {
      id: 'y1',
    });
    expect(replay).toEqual(first);
    expect(fake.bed_allocations.create).toHaveBeenCalledTimes(1);

    const raced = makeDouble({ id: 'g1' });
    (raced.prisma as { bed_allocations: unknown }).bed_allocations =
      raced.bed_allocations;
    raced.prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['intent_id'] },
      }),
    );
    raced.bed_allocations.findFirst.mockResolvedValue({
      intent_id: input().intentId,
      effect_digest: 'other-digest',
    });
    const conflict = await allocateBedAtomic(raced.prisma as never, input(), {
      id: 'y1',
    }).catch((e: unknown) => e);
    expect(conflict).toBeInstanceOf(ConflictException);

    raced.prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['live_student'] },
      }),
    );
    const taken = await allocateBedAtomic(raced.prisma as never, input(), {
      id: 'y1',
    }).catch((e: unknown) => e);
    expect(taken).toBeInstanceOf(BadRequestException);
    expect((taken as BadRequestException).getResponse()).toMatchObject({
      code: 'NOT_ELIGIBLE',
    });
  });
});
