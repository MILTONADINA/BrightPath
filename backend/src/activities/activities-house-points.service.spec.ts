import { Test, TestingModule } from '@nestjs/testing';
import { ActivitiesHousePointsService } from './activities-house-points.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ActivitiesHousePointsService — idempotency guard', () => {
  let service: ActivitiesHousePointsService;

  const mockPrisma = {
    $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(mockPrisma)),
    houses: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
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
    expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(2);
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

    // Pin the clock: a wall-clock delta flaked under CI load.
    const fixedNow = Date.parse('2026-10-30T12:00:00.000Z');
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(fixedNow);
    try {
      await service.awardHousePoints({ ...baseAward });
    } finally {
      nowSpy.mockRestore();
    }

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
    expect(fixedNow - where.created_at.gte.getTime()).toBe(3000);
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
});
