import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { MiscHouseholdStudentsService } from './misc-household-students.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MiscHouseholdStudentsService', () => {
  let service: MiscHouseholdStudentsService;

  const mockPrisma: any = {
    profiles: { findUnique: jest.fn() },
    households: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    household_students: { findFirst: jest.fn(), create: jest.fn() },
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
    mockPrisma.households.findFirst.mockResolvedValue({ id: 'h1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's1' });
    mockPrisma.household_students.findFirst.mockResolvedValue(null);
  });

  afterEach(() => jest.clearAllMocks());

  it('creates a new active link when none exists', async () => {
    const created = { id: 'hs1', household_id: 'h1', student_id: 's1' };
    mockPrisma.household_students.create.mockResolvedValue(created);

    const result = await service.linkStudent('u1', 'h1', 's1');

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

    const result = await service.linkStudent('u1', 'h1', 's1');

    expect(result).toEqual(winner);
  });

  it('re-throws a non-P2002 create failure', async () => {
    mockPrisma.household_students.create.mockRejectedValue(
      new Error('db down'),
    );

    await expect(service.linkStudent('u1', 'h1', 's1')).rejects.toThrow(
      'db down',
    );
  });
});
