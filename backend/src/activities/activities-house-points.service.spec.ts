import { Test, TestingModule } from '@nestjs/testing';
import { ActivitiesHousePointsService } from './activities-house-points.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ActivitiesHousePointsService — idempotency guard', () => {
  let service: ActivitiesHousePointsService;

  const mockPrisma = {
    $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(mockPrisma)),
    houses: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    academic_years: { findFirst: jest.fn() },
    tenants: { findUnique: jest.fn() },
    house_points: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
  };

  const baseAward = {
    tenant_id: 't1',
    house_id: 'h1',
    student_id: 's1',
    points: 10,
    reason: 'Excellent participation',
    category: 'academic',
    awarded_by: 'u1',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivitiesHousePointsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(ActivitiesHousePointsService);

    mockPrisma.houses.findFirst.mockResolvedValue({ id: 'h1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's1' });
    mockPrisma.academic_years.findFirst.mockResolvedValue(null);
    mockPrisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
  });

  it('collapses two identical awards within the window to ONE row', async () => {
    const created = { id: 'hp1', ...baseAward, created_at: new Date() };
    // First call: no duplicate found → create.
    mockPrisma.house_points.findFirst.mockResolvedValueOnce(null);
    mockPrisma.house_points.create.mockResolvedValueOnce(created);
    // Second (replayed) call: duplicate found → return existing, no create.
    mockPrisma.house_points.findFirst.mockResolvedValueOnce(created);

    const first = await service.awardHousePoints({ ...baseAward });
    const second = await service.awardHousePoints({ ...baseAward });

    expect(first).toEqual(created);
    expect(second).toEqual(created);
    expect(mockPrisma.house_points.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(2);
  });

  it('does NOT collapse an award with a different reason', async () => {
    mockPrisma.house_points.findFirst.mockResolvedValue(null);
    mockPrisma.house_points.create.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'x', ...data }),
    );

    await service.awardHousePoints({ ...baseAward });
    await service.awardHousePoints({
      ...baseAward,
      reason: 'Different reason',
    });

    expect(mockPrisma.house_points.create).toHaveBeenCalledTimes(2);
  });

  it('scopes the duplicate lookup to a 3s window and exact award fields', async () => {
    mockPrisma.house_points.findFirst.mockResolvedValue(null);
    mockPrisma.house_points.create.mockResolvedValue({ id: 'y', ...baseAward });

    await service.awardHousePoints({ ...baseAward });

    const where = mockPrisma.house_points.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: 't1',
      house_id: 'h1',
      student_id: 's1',
      points: 10,
      reason: 'Excellent participation',
      category: 'academic',
      awarded_by: 'u1',
    });
    expect(where.created_at.gte).toBeInstanceOf(Date);
    expect(Date.now() - where.created_at.gte.getTime()).toBeLessThanOrEqual(
      3500,
    );
  });

  it('collapses a replayed deduct on the negated points value', async () => {
    const stored = { id: 'hp2', ...baseAward, points: -10 };
    mockPrisma.house_points.findFirst.mockResolvedValueOnce(null);
    mockPrisma.house_points.create.mockResolvedValueOnce(stored);
    mockPrisma.house_points.findFirst.mockResolvedValueOnce(stored);

    await service.deductHousePoints({ ...baseAward });
    await service.deductHousePoints({ ...baseAward });

    // Duplicate lookup must search for the negated (stored) points value.
    expect(
      mockPrisma.house_points.findFirst.mock.calls[0][0].where.points,
    ).toBe(-10);
    expect(mockPrisma.house_points.create).toHaveBeenCalledTimes(1);
  });

  it('stamps a new award with the tenant year containing today', async () => {
    mockPrisma.house_points.findFirst.mockResolvedValue(null);
    mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'y-2026' });
    mockPrisma.house_points.create.mockResolvedValue({ id: 'hp' });

    await service.awardHousePoints({ ...baseAward });

    const where = mockPrisma.academic_years.findFirst.mock.calls[0][0].where;
    expect(where.tenant_id).toBe('t1');
    expect(where.start_date.lte).toBeInstanceOf(Date);
    expect(where.end_date.gte).toBeInstanceOf(Date);
    expect(mockPrisma.house_points.create.mock.calls[0][0].data).toMatchObject({
      academic_year_id: 'y-2026',
      points: 10,
    });
  });

  it('leaves academic_year_id null when no year covers the award date', async () => {
    mockPrisma.house_points.findFirst.mockResolvedValue(null);
    mockPrisma.academic_years.findFirst.mockResolvedValue(null);
    mockPrisma.house_points.create.mockResolvedValue({ id: 'hp' });

    await service.awardHousePoints({ ...baseAward });

    expect(
      mockPrisma.house_points.create.mock.calls[0][0].data.academic_year_id,
    ).toBeNull();
  });

  it('keeps a caller-supplied academic year without a lookup', async () => {
    mockPrisma.house_points.findFirst.mockResolvedValue(null);
    mockPrisma.house_points.create.mockResolvedValue({ id: 'hp' });

    await service.awardHousePoints({ ...baseAward, academic_year_id: 'y-x' });

    expect(mockPrisma.academic_years.findFirst).not.toHaveBeenCalled();
    expect(
      mockPrisma.house_points.create.mock.calls[0][0].data.academic_year_id,
    ).toBe('y-x');
  });

  describe('year lookup for an award without awarded_date', () => {
    afterEach(() => jest.useRealTimers());

    const awardAt = async (now: string) => {
      jest.useFakeTimers({ now: new Date(now) });
      mockPrisma.house_points.findFirst.mockResolvedValue(null);
      mockPrisma.house_points.create.mockResolvedValue({ id: 'hp' });
      await service.awardHousePoints({ ...baseAward });
      return mockPrisma.academic_years.findFirst.mock.calls[0][0].where;
    };

    it('uses the date-only day so the last day of the year still matches', async () => {
      const where = await awardAt('2026-12-10T10:00:00.000Z');
      // end_date is a @db.Date (midnight): an instant at 10:00 would miss it.
      expect(where.end_date.gte).toEqual(new Date('2026-12-10T00:00:00.000Z'));
      expect(where.start_date.lte).toEqual(
        new Date('2026-12-10T00:00:00.000Z'),
      );
    });

    it('uses the tenant-local day, not the UTC day', async () => {
      // 22:30Z on 10 Dec is already 11 Dec in Africa/Nairobi (UTC+3).
      const where = await awardAt('2026-12-10T22:30:00.000Z');
      expect(where.end_date.gte).toEqual(new Date('2026-12-11T00:00:00.000Z'));
      expect(
        mockPrisma.house_points.create.mock.calls[0][0].data.awarded_date,
      ).toEqual(new Date('2026-12-11T00:00:00.000Z'));
    });

    it('truncates a supplied date-time to its calendar day', async () => {
      mockPrisma.house_points.findFirst.mockResolvedValue(null);
      mockPrisma.house_points.create.mockResolvedValue({ id: 'hp' });
      await service.awardHousePoints({
        ...baseAward,
        awarded_date: '2026-12-10T15:00:00.000Z',
      });
      expect(
        mockPrisma.academic_years.findFirst.mock.calls[0][0].where.end_date.gte,
      ).toEqual(new Date('2026-12-10T00:00:00.000Z'));
    });
  });
});
