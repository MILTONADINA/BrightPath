import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { PracticeTestsService } from './practice-tests.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PracticeTestsService', () => {
  let service: PracticeTestsService;

  const prisma = {
    profiles: { findUnique: jest.fn() },
    kcpe_prep_modules: { findMany: jest.fn() },
  };

  const USER = 'user-1';
  const TENANT = 'tenant-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PracticeTestsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(PracticeTestsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns tenant-scoped active modules mapped to the portal shape', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.kcpe_prep_modules.findMany.mockResolvedValue([
      {
        id: 'm1',
        topic: 'Fractions',
        subject: 'mathematics',
        difficulty_level: 'easy',
        practice_questions: [{ id: 'q1' }],
      },
    ]);

    const result = await service.list(USER, 'mathematics');

    expect(result).toEqual([
      {
        id: 'm1',
        topic: 'Fractions',
        subject: 'mathematics',
        difficulty_level: 'easy',
        practice_questions: [{ id: 'q1' }],
      },
    ]);
    expect(prisma.kcpe_prep_modules.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, is_active: true, subject: 'mathematics' },
      }),
    );
  });

  it('omits the subject filter when no subject is supplied', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.kcpe_prep_modules.findMany.mockResolvedValue([]);

    await service.list(USER);

    expect(prisma.kcpe_prep_modules.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, is_active: true },
      }),
    );
  });

  it('defaults difficulty and coerces non-array questions', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.kcpe_prep_modules.findMany.mockResolvedValue([
      {
        id: 'm2',
        topic: 'Verbs',
        subject: 'english',
        difficulty_level: null,
        practice_questions: null,
      },
    ]);

    const result = await service.list(USER);

    expect(result[0].difficulty_level).toBe('medium');
    expect(result[0].practice_questions).toEqual([]);
  });

  it('throws BadRequest when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.list(USER)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.kcpe_prep_modules.findMany).not.toHaveBeenCalled();
  });
});
