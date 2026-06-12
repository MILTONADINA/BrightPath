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
  const mockPrisma = { $queryRaw: queryRaw };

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
  });

  it('listHouses scopes to the tenant', async () => {
    queryRaw.mockResolvedValue([]);
    await service.listHouses('tenant-2');
    expect(boundValues()).toContain('tenant-2');
  });

  it('listAttendance clamps the limit and scopes to the tenant', async () => {
    queryRaw.mockResolvedValue([]);
    await service.listAttendance('tenant-3', 9999);
    const values = boundValues();
    expect(values).toContain('tenant-3');
    expect(values).toContain(100);
  });

  it('markAttendance binds the tenant id and student id', async () => {
    queryRaw.mockResolvedValue([{ id: 'h1' }]);
    await service.markAttendance('tenant-4', {
      student_id: 'stu-1',
      date: '2026-06-12',
      status: 'present',
    });
    const values = boundValues();
    expect(values).toContain('tenant-4');
    expect(values).toContain('stu-1');
  });
});
