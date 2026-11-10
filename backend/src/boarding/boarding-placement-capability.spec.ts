import { ForbiddenException } from '@nestjs/common';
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
    bedNumber: 'B1',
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
});
