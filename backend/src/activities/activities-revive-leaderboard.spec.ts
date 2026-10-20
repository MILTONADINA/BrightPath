import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ActivitiesParticipationService } from './activities-participation.service';
import { ActivitiesHousePointsService } from './activities-house-points.service';
import { HouseLeaderboardQueryDto } from './dto/activities.dto';
import type { PrismaService } from '../prisma/prisma.service';

describe('activity participation revive clears left_date', () => {
  const prisma = {
    user_roles: { findMany: jest.fn() },
    organizations: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    tenants: { findUnique: jest.fn() },
    extra_curricular_activities: { findFirst: jest.fn() },
    academic_years: { findFirst: jest.fn() },
    activity_participation: {
      findFirst: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const service = new ActivitiesParticipationService(
    prisma as unknown as PrismaService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation(
      (cb: (t: typeof prisma) => unknown) => cb(prisma),
    );
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'UTC' });
    prisma.students.findFirst.mockResolvedValue({
      id: 's1',
      organization_id: 'org-1',
    });
    prisma.extra_curricular_activities.findFirst.mockResolvedValue({
      id: 'a1',
      organization_id: 'org-1',
      max_members: null,
    });
    prisma.academic_years.findFirst.mockResolvedValue({ id: 'ay1' });
  });

  it('enrollStudent re-enrol of an inactive row resets left_date to null', async () => {
    prisma.activity_participation.findFirst.mockResolvedValue({
      id: 'p-old',
      status: 'inactive',
      left_date: new Date('2026-09-01'),
    });
    prisma.activity_participation.update.mockResolvedValue({ id: 'p-old' });
    await service.enrollStudent({
      studentId: 's1',
      activityId: 'a1',
      tenantId: 't1',
      actorUserId: 'u1',
    });
    expect(
      prisma.activity_participation.update.mock.calls[0][0].data,
    ).toMatchObject({ status: 'active', left_date: null });
  });

  it('PATCH status=active on an inactive row resets left_date to null', async () => {
    prisma.activity_participation.findFirst.mockResolvedValue({
      id: 'p1',
      status: 'inactive',
      activity_id: 'a1',
      students: { organization_id: 'org-1' },
      extra_curricular_activities: { organization_id: 'org-1' },
    });
    prisma.activity_participation.count.mockResolvedValue(0);
    prisma.activity_participation.update.mockResolvedValue({ id: 'p1' });
    await service.updateParticipation('p1', 't1', { status: 'active' }, 'u1');
    expect(
      prisma.activity_participation.update.mock.calls[0][0].data,
    ).toMatchObject({ status: 'active', left_date: null });
  });
});

describe('house leaderboard academicYearId', () => {
  const YEAR = {
    id: '11111111-1111-4111-8111-111111111111',
    start_date: new Date('2026-01-05'),
    end_date: new Date('2026-12-04'),
  };
  const prisma = {
    user_roles: { findMany: jest.fn() },
    organizations: { findMany: jest.fn() },
    academic_years: { findFirst: jest.fn() },
    house_points: { groupBy: jest.fn() },
    houses: { findMany: jest.fn() },
  };
  const service = new ActivitiesHousePointsService(
    prisma as unknown as PrismaService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    prisma.house_points.groupBy.mockResolvedValue([]);
    prisma.houses.findMany.mockResolvedValue([]);
  });

  it('filters the points groupBy to the requested academic year', async () => {
    prisma.academic_years.findFirst.mockResolvedValue(YEAR);
    await service.getHousePointsLeaderboard('t1', 'u1', YEAR.id);
    expect(prisma.academic_years.findFirst.mock.calls[0][0].where).toEqual({
      id: YEAR.id,
      tenant_id: 't1',
    });
    expect(prisma.house_points.groupBy.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      OR: [
        { academic_year_id: YEAR.id },
        {
          academic_year_id: null,
          awarded_date: { gte: YEAR.start_date, lte: YEAR.end_date },
        },
      ],
    });
  });

  it('404s a year outside the tenant', async () => {
    prisma.academic_years.findFirst.mockResolvedValue(null);
    await expect(
      service.getHousePointsLeaderboard('t1', 'u1', YEAR.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.house_points.groupBy).not.toHaveBeenCalled();
  });

  it('without a year the groupBy carries no year predicate', async () => {
    await service.getHousePointsLeaderboard('t1', 'u1');
    expect(prisma.house_points.groupBy.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
    });
  });

  it('query DTO accepts a UUID and rejects a malformed academicYearId', async () => {
    const ok = plainToInstance(HouseLeaderboardQueryDto, {
      academicYearId: YEAR.id,
    });
    expect(await validate(ok)).toHaveLength(0);
    const bad = plainToInstance(HouseLeaderboardQueryDto, {
      academicYearId: 'not-a-uuid',
    });
    expect((await validate(bad)).length).toBeGreaterThan(0);
  });
});
