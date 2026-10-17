import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { MiscHouseholdStudentsService } from './misc-household-students.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MiscHouseholdStudentsService', () => {
  let service: MiscHouseholdStudentsService;
  const SCHOOL_A = {
    tenantWide: false,
    organizationIds: ['school-a'],
  } as const;
  const TENANT_WIDE = { tenantWide: true, organizationIds: [] } as const;

  const mockPrisma: any = {
    profiles: { findUnique: jest.fn() },
    households: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    household_students: { findFirst: jest.fn(), create: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscHouseholdStudentsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(MiscHouseholdStudentsService);

    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    mockPrisma.students.findFirst.mockResolvedValue({
      id: 's1',
      organization_id: 'school-a',
    });
    mockPrisma.household_students.findFirst.mockResolvedValue(null);
    mockPrisma.$queryRaw
      .mockResolvedValueOnce([{ id: 'h1' }])
      .mockResolvedValueOnce([]);
    mockPrisma.$transaction.mockImplementation(
      (callback: (tx: unknown) => unknown) => callback(mockPrisma),
    );
  });

  afterEach(() => jest.resetAllMocks());

  it('creates a new active link when none exists', async () => {
    const created = { id: 'hs1', household_id: 'h1', student_id: 's1' };
    mockPrisma.household_students.create.mockResolvedValue(created);

    const result = await service.linkStudent('u1', 'h1', 's1', SCHOOL_A);

    expect(result).toEqual(created);
    expect(mockPrisma.household_students.create).toHaveBeenCalledWith({
      data: { tenant_id: 'tenant-1', household_id: 'h1', student_id: 's1' },
    });
  });

  // Concurrency backstop: the findFirst → create pre-check is non-atomic, so a
  // partial unique index enforces the natural key at the DB. When the loser of a
  // concurrent double-link hits it (P2002), the service must re-read and return
  // the winner's row idempotently — not surface a 5xx or a duplicate active row.
  it('returns the existing link when a concurrent double-link loses the race (P2002)', async () => {
    const winner = { id: 'hs-winner', household_id: 'h1', student_id: 's1' };
    // pre-check reads null (nothing yet); after the P2002, the re-read returns
    // the row the winning request inserted.
    mockPrisma.household_students.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    mockPrisma.household_students.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    const result = await service.linkStudent('u1', 'h1', 's1', SCHOOL_A);

    expect(result).toEqual(winner);
  });

  it('re-throws a non-P2002 create failure', async () => {
    mockPrisma.household_students.create.mockRejectedValue(
      new Error('db down'),
    );

    await expect(
      service.linkStudent('u1', 'h1', 's1', SCHOOL_A),
    ).rejects.toThrow('db down');
  });

  it('denies a school-A finance role linking a school-B student', async () => {
    mockPrisma.students.findFirst.mockResolvedValue({
      id: 's-b',
      organization_id: 'school-b',
    });

    await expect(
      service.linkStudent('u1', 'h1', 's-b', SCHOOL_A),
    ).rejects.toThrow('every household school');
    expect(mockPrisma.household_students.create).not.toHaveBeenCalled();
  });

  it('requires authority for every school already participating in a household', async () => {
    mockPrisma.$queryRaw
      .mockReset()
      .mockResolvedValueOnce([{ id: 'h1' }])
      .mockResolvedValueOnce([{ organization_id: 'school-b' }]);

    await expect(
      service.linkStudent('u1', 'h1', 's1', SCHOOL_A),
    ).rejects.toThrow('every household school');
  });

  it('preserves a multi-school household for authority covering both schools', async () => {
    mockPrisma.$queryRaw
      .mockReset()
      .mockResolvedValueOnce([{ id: 'h1' }])
      .mockResolvedValueOnce([{ organization_id: 'school-b' }]);
    mockPrisma.household_students.create.mockResolvedValue({ id: 'hs1' });

    await expect(
      service.linkStudent('u1', 'h1', 's1', {
        tenantWide: false,
        organizationIds: ['school-a', 'school-b'],
      }),
    ).resolves.toEqual({ id: 'hs1' });
  });

  it('preserves tenant-wide finance authority and legacy multi-school households', async () => {
    mockPrisma.$queryRaw
      .mockReset()
      .mockResolvedValueOnce([{ id: 'h1' }])
      .mockResolvedValueOnce([{ organization_id: 'school-b' }]);
    mockPrisma.household_students.create.mockResolvedValue({ id: 'hs1' });

    await expect(
      service.linkStudent('u1', 'h1', 's1', TENANT_WIDE),
    ).resolves.toEqual({ id: 'hs1' });
  });

  it('locks the tenant household before reading authority and writing', async () => {
    mockPrisma.household_students.create.mockResolvedValue({ id: 'hs1' });

    await service.linkStudent('u1', 'h1', 's1', SCHOOL_A);

    const sql = mockPrisma.$queryRaw.mock.calls[0][0] as {
      strings: string[];
      values: unknown[];
    };
    expect(sql.strings.join(' ')).toContain('FOR UPDATE');
    expect(sql.values).toEqual(expect.arrayContaining(['h1', 'tenant-1']));
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
  });
});
