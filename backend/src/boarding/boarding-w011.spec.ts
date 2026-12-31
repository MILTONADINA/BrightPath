import { BadRequestException } from '@nestjs/common';
import { allocateBedAtomic } from './boarding-bed-allocation-write.helper';
import { BoardingAllocationsService } from './boarding-allocations.service';

const input = {
  studentId: '10000000-0000-4000-8000-000000000011',
  roomId: '20000000-0000-4000-8000-000000000011',
  bedNumber: '1',
  startDate: new Date('2026-01-10T00:00:00.000Z'),
  tenantId: '30000000-0000-4000-8000-000000000011',
};

function allocationTransaction(capacity: number, occupied: number) {
  const tx = {
    $queryRaw: jest
      .fn()
      .mockResolvedValueOnce([{ id: input.studentId }])
      .mockResolvedValueOnce([{ id: 'year-W011' }])
      .mockResolvedValueOnce([
        {
          id: input.roomId,
          dormitory_id: 'd-w011',
          organization_id: 'org-w011',
        },
      ]),
    // BP-BOARDING-PLACE-001: the BOARDING_PLACE grant for the room's dormitory.
    boarding_placement_assignments: {
      findFirst: jest.fn().mockResolvedValue({ id: 'grant-w011' }),
    },
    boarding_placement_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({
        version: 1,
        inclusive_placement_review: false,
        safeguarding_review_required: false,
      }),
    },
    dormitory_rooms: {
      findFirst: jest.fn().mockResolvedValue({
        id: input.roomId,
        dormitory_id: 'dorm-W011',
        capacity,
        is_active: true,
        dormitories: {
          gender_restriction: 'mixed',
          organization_id: 'organization-W011',
        },
      }),
    },
    students: {
      findFirst: jest.fn().mockResolvedValue({
        gender: 'female',
        organization_id: 'organization-W011',
      }),
    },
    bed_allocations: {
      findFirst: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(occupied),
      create: jest.fn().mockResolvedValue({ id: 'created-W011' }),
    },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((run: (client: typeof tx) => unknown) => run(tx)),
  };
  return { prisma, tx };
}

/** A live BOARDING_PLACE holder, so the real gate admits the end. */
const ENDER_SCOPE = { tenantWide: true, organizationIds: [] };
function withPlacer<T extends object>(tables: T) {
  const db = {
    ...tables,
    boarding_placement_assignments: {
      findFirst: jest.fn().mockResolvedValue({ id: 'grant-1' }),
    },
    $queryRaw: jest
      .fn()
      .mockResolvedValue([{ dormitory_id: 'd1', organization_id: 'o1' }]),
    $transaction: (work: (tx: unknown) => unknown) => work(db),
  };
  return db;
}

describe('W011 boarding allocation invariants', () => {
  it('locks and re-reads the room before enforcing its current capacity', async () => {
    const { prisma, tx } = allocationTransaction(2, 2);

    await expect(
      allocateBedAtomic(prisma as never, input, { id: 'year-W011' }),
    ).rejects.toThrow('Room is at full capacity');

    const roomLock = tx.$queryRaw.mock.calls[2][0].strings.join('');
    expect(roomLock).toContain('FOR UPDATE OF r, d');
    expect(roomLock).toContain('d.tenant_id');
    expect(tx.dormitory_rooms.findFirst).toHaveBeenCalledTimes(1);
    expect(tx.bed_allocations.create).not.toHaveBeenCalled();
  });

  it('preserves a legitimate allocation below the transaction-current capacity', async () => {
    const { prisma, tx } = allocationTransaction(3, 2);

    await expect(
      allocateBedAtomic(prisma as never, input, { id: 'year-W011' }),
    ).resolves.toEqual({ id: 'created-W011' });
    expect(tx.bed_allocations.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        bed_number: '1',
        dormitory_id: 'dorm-W011',
        status: 'occupied',
      }),
    });
  });

  it('rejects ending an occupied allocation before its start at the CAS boundary', async () => {
    const prisma = {
      bed_allocations: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findFirst: jest.fn().mockResolvedValue({
          allocation_date: new Date('2026-02-10T00:00:00.000Z'),
          status: 'occupied',
        }),
      },
    };
    const service = new BoardingAllocationsService(withPlacer(prisma) as never);

    await expect(
      service.endBedAllocation(
        'allocation-W011',
        input.tenantId,
        new Date('2026-02-09T00:00:00.000Z'),
        ENDER_SCOPE,
        'actor-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.bed_allocations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'occupied',
          allocation_date: { lte: new Date('2026-02-09T00:00:00.000Z') },
        }),
      }),
    );
  });

  it('preserves a valid occupied-to-vacated transition on the start date', async () => {
    const persisted = { id: 'ended-W011', status: 'vacated' };
    const prisma = {
      bed_allocations: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(persisted),
      },
    };
    const service = new BoardingAllocationsService(withPlacer(prisma) as never);
    const end = new Date('2026-02-10T00:00:00.000Z');

    await expect(
      service.endBedAllocation(
        'allocation-W011',
        input.tenantId,
        end,
        ENDER_SCOPE,
        'actor-1',
      ),
    ).resolves.toEqual(persisted);
    expect(prisma.bed_allocations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ allocation_date: { lte: end } }),
      }),
    );
  });

  it('returns a non-vacuous continuation contract instead of truncating at 100', async () => {
    const rows = Array.from({ length: 101 }, (_, index) => ({
      id: `allocation-W011-${String(index).padStart(3, '0')}`,
      created_at: new Date(2026, 0, 1, 0, 0, index),
    }));
    const prisma = {
      boarding_occupancy_observations: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      bed_allocations: {
        findMany: jest.fn().mockResolvedValue(rows),
        count: jest.fn().mockResolvedValue(101),
      },
    };
    const service = new BoardingAllocationsService(prisma as never);

    const result = await service.findBedAllocations(input.tenantId, {
      limit: 100,
    });

    expect(result.data.length).toBeGreaterThan(0);
    expect(result.data).toHaveLength(100);
    expect(result.data[0].id).toBe('allocation-W011-000');
    expect(result.meta).toMatchObject({
      total: 101,
      limit: 100,
      hasMore: true,
      nextCursor: expect.any(String),
    });
    expect(prisma.bed_allocations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 101 }),
    );
  });

  it('preserves a genuine final page as complete', async () => {
    const row = {
      id: 'final-allocation-W011',
      created_at: new Date('2026-01-01T00:00:00.000Z'),
    };
    const prisma = {
      boarding_occupancy_observations: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      bed_allocations: {
        findMany: jest.fn().mockResolvedValue([row]),
        count: jest.fn().mockResolvedValue(1),
      },
    };
    const service = new BoardingAllocationsService(prisma as never);

    const result = await service.findBedAllocations(input.tenantId, {
      limit: 100,
    });
    expect(result.data).toEqual([{ ...row, physical_state: 'NOT_RECORDED' }]);
    expect(result.meta).toMatchObject({ hasMore: false, nextCursor: null });
  });
});
