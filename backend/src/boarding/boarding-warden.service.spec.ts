import { Test, TestingModule } from '@nestjs/testing';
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

  it('BP-BOARDING-ROLL-CALL-001: the legacy markAttendance upsert is removed; the service has no per-learner write', () => {
    expect('markAttendance' in service).toBe(false);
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
