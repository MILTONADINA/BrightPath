import { createHash } from 'crypto';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { BoardingAllocationsService } from './boarding-allocations.service';
import { BoardingExeatService } from './boarding-exeat.service';
import { BoardingHostelsService } from './boarding-hostels.service';
import {
  assertSameBoardingOrganization,
  boardingNullableOrganizationScopeSql,
  boardingOrganizationScopeSql,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';
import {
  listBedAllocations,
  listDormitoryRooms,
  listExeatRequests,
  listMessBills,
} from './boarding-operational-list.helper';
import { BoardingRoomsService } from './boarding-rooms.service';
import { BoardingStatsService } from './boarding-stats.service';
import { BoardingWardenAllocationsService } from './boarding-warden-allocations.service';
import { BoardingWardenService } from './boarding-warden.service';
import { Prisma } from '@prisma/client';

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL_A = '20000000-0000-4000-8000-000000000001';
const SCHOOL_B = '20000000-0000-4000-8000-000000000002';
const SCHOOL_A_SCOPE = {
  tenantWide: false,
  organizationIds: [SCHOOL_A],
};
const ORG_FILTER = { organization_id: { in: [SCHOOL_A] } };

const sqlText = (query: Prisma.Sql) => query.strings.join('');

describe('R123 boarding organization isolation', () => {
  it('fails closed for an empty nullable scope and mismatched residence school', () => {
    const predicate = boardingNullableOrganizationScopeSql(
      Prisma.sql`row.organization_id`,
      { tenantWide: false, organizationIds: [] },
    );

    expect(sqlText(predicate)).toContain('AND FALSE');
    expect(() => assertSameBoardingOrganization(SCHOOL_A, SCHOOL_B)).toThrow(
      ForbiddenException,
    );
  });

  it('returns school A dormitories only, while a real tenant-wide role sees both schools', async () => {
    const rows = [
      { id: 'dorm-a', organization_id: SCHOOL_A, name: 'A' },
      { id: 'dorm-b', organization_id: SCHOOL_B, name: 'B' },
    ];
    const visible = (where: any) => {
      const allowed = where.organization_id?.in;
      return allowed
        ? rows.filter((row) => allowed.includes(row.organization_id))
        : rows;
    };
    const prisma = {
      dormitories: {
        findMany: jest.fn(({ where }) => visible(where)),
        count: jest.fn(({ where }) => visible(where).length),
      },
    };
    const service = new BoardingRoomsService(prisma as never);

    const schoolA = await service.findAllDormitories(
      TENANT,
      {},
      SCHOOL_A_SCOPE,
    );
    const tenantWide = await service.findAllDormitories(
      TENANT,
      {},
      TENANT_WIDE_BOARDING_SCOPE,
    );

    expect(schoolA.data.map((row) => row.id)).toEqual(['dorm-a']);
    expect(tenantWide.data.map((row) => row.id)).toEqual(['dorm-a', 'dorm-b']);
  });

  it('denies a same-tenant school-B room ID and keeps school on the actual update', async () => {
    const rooms = [
      { id: 'room-a', organization_id: SCHOOL_A, capacity: 4 },
      { id: 'room-b', organization_id: SCHOOL_B, capacity: 4 },
    ];
    const findFirst = jest.fn(({ where }: any) => {
      const allowed = where.dormitories?.organization_id?.in;
      return (
        rooms.find(
          (room) =>
            room.id === where.id &&
            (!allowed || allowed.includes(room.organization_id)),
        ) ?? null
      );
    });
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const service = new BoardingRoomsService({
      dormitory_rooms: { findFirst, updateMany },
    } as never);

    await expect(
      service.updateRoom('room-b', TENANT, { capacity: 6 }, SCHOOL_A_SCOPE),
    ).rejects.toThrow('Room not found');
    expect(updateMany).not.toHaveBeenCalled();

    await service.updateRoom('room-a', TENANT, { capacity: 6 }, SCHOOL_A_SCOPE);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'room-a',
          dormitories: { tenant_id: TENANT, ...ORG_FILTER },
        },
      }),
    );
  });

  it('places organization predicates on every identity-bearing boarding list', async () => {
    const prisma = {
      bed_allocations: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      dormitory_rooms: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      exeat_requests: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      mess_bills: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    };

    await listBedAllocations(prisma as never, TENANT, {}, SCHOOL_A_SCOPE);
    await listDormitoryRooms(
      prisma as never,
      TENANT,
      undefined,
      {},
      SCHOOL_A_SCOPE,
    );
    await listExeatRequests(prisma as never, TENANT, {}, SCHOOL_A_SCOPE);
    await listMessBills(prisma as never, TENANT, {}, SCHOOL_A_SCOPE);

    const calls = [
      prisma.bed_allocations.findMany.mock.calls[0][0].where,
      prisma.dormitory_rooms.findMany.mock.calls[0][0].where,
      prisma.exeat_requests.findMany.mock.calls[0][0].where,
      prisma.mess_bills.findMany.mock.calls[0][0].where,
    ];
    for (const where of calls) {
      expect(JSON.stringify(where)).toContain(SCHOOL_A);
      expect(JSON.stringify(where)).not.toContain(SCHOOL_B);
    }
  });

  it('keeps school scope on bed, exeat, and mess actual writes', async () => {
    const bedUpdate = jest.fn().mockResolvedValue({ count: 1 });
    const bedPrisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      bed_allocations: {
        updateMany: bedUpdate,
        findFirst: jest.fn().mockResolvedValue({ id: 'bed-a' }),
      },
    };
    await new BoardingAllocationsService(
      bedPrisma as never,
    ).transitionAllocationStatus('bed-a', TENANT, 'active', SCHOOL_A_SCOPE);

    const exeatUpdate = jest.fn().mockResolvedValue({ count: 1 });
    const EMPTY_CUSTODY_FINGERPRINT = createHash('sha256')
      .update('[]')
      .digest('hex');
    const exeatPrisma = {
      exeat_requests: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'exeat-a',
          student_id: 'student-a',
          status: 'pending',
          custody_fingerprint: EMPTY_CUSTODY_FINGERPRINT,
          policy_version: 1,
        }),
        updateMany: exeatUpdate,
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-a' }),
      },
      boarding_placement_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({ version: 1 }),
      },
      boarding_leave_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({ version: 1 }),
      },
      student_guardians: { findMany: jest.fn().mockResolvedValue([]) },
      boarding_leave_decisions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'student-a' }]),
      $transaction: jest.fn((run: (tx: unknown) => unknown) =>
        run(exeatPrisma),
      ),
    };
    await new BoardingExeatService(exeatPrisma as never).approveExeatRequest(
      'exeat-a',
      TENANT,
      'approver-a',
      SCHOOL_A_SCOPE,
      {
        intentId: 'intent-decide-leave-03',
        custodySnapshotRef: EMPTY_CUSTODY_FINGERPRINT,
      },
    );

    const messUpdate = jest.fn().mockResolvedValue({ count: 1 });
    const messPrisma = {
      mess_bills: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'mess-a',
          total_amount: 100,
          amount_paid: 0,
        }),
        updateMany: messUpdate,
      },
    };
    await new BoardingExeatService(messPrisma as never).updateMessBill(
      'mess-a',
      { notes: 'scope proof' },
      TENANT,
      SCHOOL_A_SCOPE,
    );

    for (const call of [bedUpdate, exeatUpdate, messUpdate]) {
      expect(JSON.stringify(call.mock.calls[0][0].where)).toContain(SCHOOL_A);
    }
  });

  it('rejects school-B student and hostel-allocation IDs before creating rows', async () => {
    const studentLookup = jest.fn(({ where }: any) => {
      const allowed = where.organization_id?.in;
      return allowed?.includes(SCHOOL_B)
        ? { id: 'student-b', organization_id: SCHOOL_B }
        : null;
    });
    const bedCreate = jest.fn();
    const allocationService = new BoardingAllocationsService({
      students: { findFirst: studentLookup },
      bed_allocations: { findFirst: jest.fn(), create: bedCreate },
    } as never);
    await expect(
      allocationService.allocateBed({
        studentId: 'student-b',
        roomId: 'room-b',
        bedNumber: '1',
        startDate: new Date('2026-09-02'),
        tenantId: TENANT,
        organizationScope: SCHOOL_A_SCOPE,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(bedCreate).not.toHaveBeenCalled();

    const exeatCreate = jest.fn();
    await expect(
      new BoardingExeatService({
        students: { findFirst: studentLookup },
        exeat_requests: { create: exeatCreate },
      } as never).createExeatRequest(
        {
          tenant_id: TENANT,
          student_id: 'student-b',
          leave_start: new Date('2026-09-02'),
        } as never,
        undefined,
        undefined,
        SCHOOL_A_SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(exeatCreate).not.toHaveBeenCalled();

    const messCreate = jest.fn();
    const hostelFind = jest.fn(({ where }: any) =>
      JSON.stringify(where).includes(SCHOOL_B) ? { id: 'hostel-b' } : null,
    );
    await expect(
      new BoardingExeatService({
        hostel_allocations: { findFirst: hostelFind },
        mess_bills: { create: messCreate },
      } as never).createMessBill(
        {
          tenant_id: TENANT,
          hostel_allocation_id: 'hostel-b',
          total_amount: 100,
        } as never,
        SCHOOL_A_SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(messCreate).not.toHaveBeenCalled();
  });

  it('scopes every school-labelled statistic and the university-hostel list', async () => {
    const prisma = {
      dormitories: { count: jest.fn().mockResolvedValue(0) },
      dormitory_rooms: {
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest.fn().mockResolvedValue({ _sum: { capacity: 0 } }),
      },
      bed_allocations: { count: jest.fn().mockResolvedValue(0) },
      exeat_requests: { count: jest.fn().mockResolvedValue(0) },
    };
    await new BoardingStatsService(prisma as never).getBoardingStats(
      TENANT,
      SCHOOL_A_SCOPE,
    );
    for (const call of [
      prisma.dormitories.count,
      prisma.dormitory_rooms.count,
      prisma.dormitory_rooms.aggregate,
      prisma.bed_allocations.count,
      prisma.exeat_requests.count,
    ]) {
      expect(JSON.stringify(call.mock.calls[0][0].where)).toContain(SCHOOL_A);
    }

    const hostelFind = jest.fn().mockResolvedValue([]);
    await new BoardingHostelsService({
      university_hostels: { findMany: hostelFind },
    } as never).findAll(TENANT, {}, SCHOOL_A_SCOPE);
    expect(hostelFind.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      ...ORG_FILTER,
    });
  });

  it('binds school scope into all raw warden reads and attendance validation', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    const service = new BoardingWardenService({
      $queryRaw: queryRaw,
      $transaction: (callback: (tx: unknown) => unknown) =>
        callback({ $queryRaw: queryRaw }),
    } as never);
    await service.getStats(TENANT, SCHOOL_A_SCOPE);
    await service.listHouses(TENANT, SCHOOL_A_SCOPE);
    await service.listAttendance(TENANT, 20, SCHOOL_A_SCOPE);
    // US-06.4 / FR-004: the legacy per-learner attendance write was removed; the
    // roll call is the only per-learner mark, so no unscoped write path remains.
    expect('markAttendance' in service).toBe(false);
    expect(queryRaw).toHaveBeenCalled();

    for (const [query] of queryRaw.mock.calls) {
      expect(sqlText(query)).toContain('organization_id');
      expect(query.values).toContain(SCHOOL_A);
    }
  });

  it('binds school scope to raw allocation lists, target resolution, and UPDATE', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([{ total: 0n }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          boarding_house_id: 'house-a',
          academic_year_id: 'year-a',
          student_id: 'student-a',
          organization_id: SCHOOL_A,
        },
      ])
      .mockResolvedValueOnce([{ id: 'student-a' }])
      .mockResolvedValueOnce([{ id: 'year-a' }])
      .mockResolvedValueOnce([{ id: 'allocation-a', status: 'active' }]);
    const prisma = {
      $queryRaw: queryRaw,
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn((run) => run(prisma)),
    };
    const service = new BoardingWardenAllocationsService(prisma as never);
    await service.listPending(TENANT, {}, SCHOOL_A_SCOPE);
    await service.transition('allocation-a', TENANT, 'active', SCHOOL_A_SCOPE);

    const relevant = [
      queryRaw.mock.calls[0],
      queryRaw.mock.calls[1],
      queryRaw.mock.calls[2],
      queryRaw.mock.calls[5],
    ];
    for (const [query] of relevant) expect(query.values).toContain(SCHOOL_A);
    expect(sqlText(queryRaw.mock.calls[5][0])).toContain(
      'UPDATE public.boarding_house_allocations',
    );
  });

  it('emits no organization restriction only for a tenant-wide grant', () => {
    const scoped = boardingOrganizationScopeSql(
      Prisma.sql`record.organization_id`,
      SCHOOL_A_SCOPE,
    );
    const tenantWide = boardingOrganizationScopeSql(
      Prisma.sql`record.organization_id`,
      TENANT_WIDE_BOARDING_SCOPE,
    );
    const missing = boardingOrganizationScopeSql(
      Prisma.sql`record.organization_id`,
      { tenantWide: false, organizationIds: [] },
    );
    expect(sqlText(scoped)).toContain(' IN (');
    expect(scoped.values).toContain(SCHOOL_A);
    expect(sqlText(missing)).toContain('AND FALSE');
    expect(missing.values).toEqual([]);
    expect(sqlText(tenantWide)).toBe('');
    expect(tenantWide.values).toEqual([]);
  });
});
