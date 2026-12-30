import { Test, TestingModule } from '@nestjs/testing';
import { DataHealthService } from './data-health.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException } from '@nestjs/common';

describe('DataHealthService', () => {
  let service: DataHealthService;
  let prisma: {
    students: { count: jest.Mock };
    staff: { count: jest.Mock };
    profiles: { count: jest.Mock; groupBy: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      students: { count: jest.fn() },
      staff: { count: jest.fn() },
      profiles: { count: jest.fn(), groupBy: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DataHealthService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(DataHealthService);
  });

  afterEach(() => jest.clearAllMocks());

  it('rejects a missing tenant instead of fabricating healthy zero counts', async () => {
    await expect(service.getDataHealth(null)).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.students.count).not.toHaveBeenCalled();
  });

  it('runs every real check and maps the counts', async () => {
    prisma.students.count
      .mockResolvedValueOnce(3) // students-no-guardian
      .mockResolvedValueOnce(5); // students-no-class
    prisma.staff.count.mockResolvedValue(2);
    prisma.profiles.groupBy.mockResolvedValue([{ email: 'a@b.c' }]);
    prisma.profiles.count.mockResolvedValue(7);

    const result = await service.getDataHealth('t-1');

    expect(result).toEqual([
      { id: 'students-no-guardian', count: 3 },
      { id: 'staff-no-department', count: 2 },
      { id: 'duplicate-emails', count: 1 },
      { id: 'students-no-class', count: 5 },
      { id: 'incomplete-profiles', count: 7 },
    ]);
    expect(prisma.students.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 't-1' }),
      }),
    );
  });

  it('degrades a single failing check to -1', async () => {
    prisma.students.count
      .mockRejectedValueOnce(new Error('boom')) // students-no-guardian
      .mockResolvedValueOnce(0); // students-no-class
    prisma.staff.count.mockResolvedValue(0);
    prisma.profiles.groupBy.mockResolvedValue([]);
    prisma.profiles.count.mockResolvedValue(0);

    const result = await service.getDataHealth('t-1');
    const guardian = result.find((r) => r.id === 'students-no-guardian');
    expect(guardian?.count).toBe(-1);
  });

  it('degrades to -1 on a non-Error rejection', async () => {
    prisma.students.count
      .mockResolvedValueOnce(0)
      .mockRejectedValueOnce('string-error'); // students-no-class
    prisma.staff.count.mockResolvedValue(0);
    prisma.profiles.groupBy.mockResolvedValue([]);
    prisma.profiles.count.mockResolvedValue(0);

    const result = await service.getDataHealth('t-1');
    const noClass = result.find((r) => r.id === 'students-no-class');
    expect(noClass?.count).toBe(-1);
  });

  it('counts duplicate-email groups via groupBy', async () => {
    prisma.students.count.mockResolvedValue(0);
    prisma.staff.count.mockResolvedValue(0);
    prisma.profiles.groupBy.mockResolvedValue([
      { email: 'a@b.c' },
      { email: 'd@e.f' },
    ]);
    prisma.profiles.count.mockResolvedValue(0);

    const result = await service.getDataHealth('t-1');
    expect(result.find((r) => r.id === 'duplicate-emails')?.count).toBe(2);
  });

  it('applies the same organization scope to every health aggregate', async () => {
    prisma.students.count.mockResolvedValue(0);
    prisma.staff.count.mockResolvedValue(0);
    prisma.profiles.groupBy.mockResolvedValue([]);
    prisma.profiles.count.mockResolvedValue(0);

    await service.getDataHealth('t-1', {
      tenantWide: false,
      organizationIds: ['school-1'],
    });

    for (const call of prisma.students.count.mock.calls) {
      expect(call[0].where.organization_id).toEqual({ in: ['school-1'] });
    }
    expect(prisma.staff.count.mock.calls[0][0].where.organization_id).toEqual({
      in: ['school-1'],
    });
    expect(prisma.profiles.groupBy.mock.calls[0][0].where.OR).toEqual([
      { organization_id: { in: ['school-1'] } },
      { school_id: { in: ['school-1'] } },
    ]);
    expect(prisma.profiles.count.mock.calls[0][0].where.AND[0].OR).toEqual([
      { organization_id: { in: ['school-1'] } },
      { school_id: { in: ['school-1'] } },
    ]);
  });

  it('lists the check ids the report is built from', () => {
    expect((service as unknown as { checkIds(): string[] }).checkIds()).toEqual(
      [
        'students-no-guardian',
        'staff-no-department',
        'duplicate-emails',
        'students-no-class',
        'incomplete-profiles',
      ],
    );
  });
});
