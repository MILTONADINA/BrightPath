import { BadRequestException, NotFoundException } from '@nestjs/common';
import { allocateBedAtomic } from './boarding-bed-allocation-write.helper';

/**
 * US-06.2 bed validity (BP-BOARDING-PLACE-001): a placement names (room_id,
 * bed_number). The bed must be a whole number from 1 to the room's capacity in
 * the actor's school. These cases drive the real placement write through a
 * transaction double, so the bounds check runs inside the same transaction as
 * the capability, policy and occupancy checks.
 */
describe('US-06.2 bed validity (BP-BOARDING-PLACE-001)', () => {
  const TENANT = 'tenant-1';
  const ACTOR = '40000000-0000-4000-8000-0000000000c2';
  const SCHOOL = 'school-a';
  const CAPACITY = 4;
  const ROOM = {
    id: 'r1',
    dormitory_id: 'd1',
    capacity: CAPACITY,
    is_active: true,
    dormitories: { gender_restriction: null, organization_id: SCHOOL },
  };
  const schoolAScope = { tenantWide: false, organizationIds: [SCHOOL] };

  const input = (bedNumber: string, scope = schoolAScope) => ({
    studentId: 's1',
    roomId: 'r1',
    bedNumber,
    startDate: new Date('2026-01-15'),
    tenantId: TENANT,
    organizationScope: scope,
    placementReason: 'House placement',
    safeguardingReviewNote: null,
    intentId: 'intent-bed-bounds-01',
    actorId: ACTOR,
  });

  // The room row is returned only when the school-scoped lock finds it, as the
  // real FOR UPDATE query does; a foreign school yields no row.
  function makeDouble(roomInScope: boolean) {
    const bed_allocations = {
      findFirst: jest.fn(async () => null),
      count: jest.fn(async () => 0),
      create: jest.fn(async () => ({ id: 'a1' })),
    };
    const tx = {
      $queryRaw: jest.fn(async () =>
        roomInScope
          ? [{ id: 'r1', dormitory_id: 'd1', organization_id: SCHOOL }]
          : [],
      ),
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
      boarding_placement_assignments: {
        findFirst: jest.fn(async () => ({ id: 'g1' })),
      },
      bed_allocations,
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    return { prisma, bed_allocations };
  }

  it.each([
    ['bed 0 (below the first bed)', '0'],
    ['bed capacity+1 (beyond the room)', String(CAPACITY + 1)],
    ['a non-numeric bed label', 'B1'],
    ['a negative bed', '-1'],
  ])(
    'US-06.2 bed validity (BP-BOARDING-PLACE-001): refuses %s with BED_INVALID and writes no bed',
    async (_label, bedNumber) => {
      const fake = makeDouble(true);

      const err = await allocateBedAtomic(
        fake.prisma as never,
        input(bedNumber),
        { id: 'y1' },
      ).catch((e: unknown) => e);

      expect(err).toBeInstanceOf(BadRequestException);
      expect((err as BadRequestException).getResponse()).toEqual(
        expect.objectContaining({ code: 'BED_INVALID' }),
      );
      expect(fake.bed_allocations.create).not.toHaveBeenCalled();
    },
  );

  it('US-06.2 bed validity (BP-BOARDING-PLACE-001): a room in another school answers the same not-found as an unknown room and writes no bed', async () => {
    const fake = makeDouble(false);

    const err = await allocateBedAtomic(
      fake.prisma as never,
      input('1', { tenantWide: false, organizationIds: ['school-b'] }),
      { id: 'y1' },
    ).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(NotFoundException);
    expect(fake.bed_allocations.create).not.toHaveBeenCalled();
  });

  it('US-06.2 bed validity (BP-BOARDING-PLACE-001): bed 1 and bed = capacity are accepted', async () => {
    for (const bedNumber of ['1', String(CAPACITY)]) {
      const fake = makeDouble(true);

      await allocateBedAtomic(fake.prisma as never, input(bedNumber), {
        id: 'y1',
      });

      expect(fake.bed_allocations.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          dormitory_room_id: 'r1',
          bed_number: bedNumber,
        }),
      });
    }
  });
});
