import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { BoardingWardenService } from './boarding-warden.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R5-05 regression: the Warden Dashboard called /boarding/warden/stats,
 * /boarding/houses and /boarding/attendance which had no backend handler (404,
 * which the dashboard escalated to a full-page ErrorState). These tests pin the
 * new handlers to tenant-scoped, parameter-bound $queryRaw.
 */
describe('BoardingWardenService (R5-05)', () => {
  let service: BoardingWardenService;
  const queryRaw = jest.fn();
  const transaction = jest.fn((callback: (tx: unknown) => unknown) =>
    callback({ $queryRaw: queryRaw }),
  );
  const mockPrisma = { $queryRaw: queryRaw, $transaction: transaction };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BoardingWardenService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(BoardingWardenService);
  });

  afterEach(() => jest.clearAllMocks());

  const boundValues = () => queryRaw.mock.calls[0][0].values as unknown[];
  const querySql = () => queryRaw.mock.calls[0][0].strings.join('');

  it('getStats binds tenant id and maps bigint aggregates to numbers', async () => {
    queryRaw.mockResolvedValue([
      { hostels: 4n, capacity: 200n, occupancy: 150n, pending_requests: 5n },
    ]);

    const result = await service.getStats('tenant-1');

    expect(boundValues()).toContain('tenant-1');
    expect(result).toEqual({
      hostels: 4,
      capacity: 200,
      occupancy: 150,
      pendingRequests: 5,
    });
    // student soft-delete does not cascade to this raw table, so both live
    // counters must join students.deleted_at instead of retaining withdrawn rows.
    expect(querySql()).toMatch(
      /boarding_house_allocations a[\s\S]*JOIN public\.students s[\s\S]*s\.deleted_at IS NULL/,
    );
    // Operational dashboard counts are current-year only; retained active and
    // pending rows from the prior year must not inflate today's occupancy.
    expect(querySql().match(/JOIN public\.academic_years y/g)).toHaveLength(2);
    expect(querySql().match(/y\.is_current = true/g)).toHaveLength(2);
  });

  it('listHouses scopes to the tenant', async () => {
    queryRaw.mockResolvedValue([]);
    await service.listHouses('tenant-2');
    expect(boundValues()).toContain('tenant-2');
    expect(querySql()).toMatch(
      /boarding_house_allocations a[\s\S]*EXISTS[\s\S]*students s[\s\S]*s\.deleted_at IS NULL/,
    );
    expect(querySql()).toMatch(
      /EXISTS[\s\S]*academic_years y[\s\S]*y\.is_current = true/,
    );
  });

  it('listAttendance clamps the limit and scopes to the tenant', async () => {
    queryRaw.mockResolvedValue([]);
    await service.listAttendance('tenant-3', 9999);
    const values = boundValues();
    expect(values).toContain('tenant-3');
    expect(values).toContain(100);
  });

  it('markAttendance locks the scoped live student and upserts in one transaction', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'stu-1', organization_id: 'org-1' }])
      .mockResolvedValueOnce([{ id: 'h1' }]);
    await service.markAttendance('tenant-4', {
      student_id: 'stu-1',
      date: '2026-06-12',
      status: 'present',
    });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(queryRaw).toHaveBeenCalledTimes(2);
    const guardValues = queryRaw.mock.calls[0][0].values as unknown[];
    expect(guardValues).toContain('tenant-4');
    expect(guardValues).toContain('stu-1');
    expect(queryRaw.mock.calls[0][0].sql as string).toContain('FOR UPDATE');
    const insertValues = queryRaw.mock.calls[1][0].values as unknown[];
    expect(insertValues).toContain('tenant-4');
    expect(insertValues).toContain('stu-1');
    expect(insertValues).toContain('org-1');
  });

  it('markAttendance is an atomic natural-key upsert (INV-CONC-001)', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'stu-1', organization_id: 'org-1' }])
      .mockResolvedValueOnce([{ id: 'existing-att', status: 'absent' }]);
    await service.markAttendance('tenant-4', {
      student_id: 'stu-1',
      date: '2026-06-12',
      status: 'absent',
    });
    expect(queryRaw).toHaveBeenCalledTimes(2);
    const upsertSql = queryRaw.mock.calls[1][0].strings.join('');
    expect(upsertSql).toContain('ON CONFLICT (tenant_id, student_id, date)');
    expect(upsertSql).toContain('DO UPDATE');
    const updateValues = queryRaw.mock.calls[1][0].values as unknown[];
    expect(updateValues).toContain('tenant-4');
  });

  it('markAttendance rejects a cross-tenant student before inserting (R8-28)', async () => {
    // Student does not belong to the caller's tenant → 404, no INSERT.
    queryRaw.mockResolvedValueOnce([]);
    await expect(
      service.markAttendance('tenant-A', {
        student_id: 'foreign-student',
        date: '2026-06-12',
        status: 'present',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('rechecks after a soft-delete interleaving and performs no write (INV-CONC-030)', async () => {
    const txQueryRaw = jest.fn().mockResolvedValueOnce([]);
    transaction.mockImplementationOnce((callback: (tx: unknown) => unknown) =>
      callback({ $queryRaw: txQueryRaw }),
    );

    await expect(
      service.markAttendance('tenant-A', {
        student_id: 'student-deleted-before-lock',
        date: '2026-09-02',
        status: 'present',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(txQueryRaw).toHaveBeenCalledTimes(1);
    expect(txQueryRaw.mock.calls[0][0].sql as string).toMatch(
      /deleted_at IS NULL[\s\S]*FOR UPDATE/,
    );
    // A mutation that moves the INSERT outside the locked transaction becomes
    // observable here: the outer client must never receive a raw write.
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('maps a missing ownership column to the exact pending migration 503', async () => {
    queryRaw.mockRejectedValueOnce({ code: '42703' });
    await expect(service.listHouses('tenant-1')).rejects.toMatchObject({
      status: 503,
      migration: '20260902090000_boarding_organization_ownership.sql',
    });
  });
});
