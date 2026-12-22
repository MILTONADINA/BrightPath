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

  it('refuses even a populated tenant catalogue until owner scope is approved', async () => {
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

    await expect(service.list(USER, 'mathematics')).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'EXAMS.PRACTICE_CATALOGUE.NOT_AVAILABLE',
      }),
    });
    expect(prisma.kcpe_prep_modules.findMany).not.toHaveBeenCalled();
  });

  it('refuses an empty catalogue rather than reporting successful emptiness', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.kcpe_prep_modules.findMany.mockResolvedValue([]);

    await expect(service.list(USER)).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'EXAMS.PRACTICE_CATALOGUE.NOT_AVAILABLE',
      }),
    });
    expect(prisma.kcpe_prep_modules.findMany).not.toHaveBeenCalled();
  });

  it('does not invent difficulty or questions for unapproved content on retry', async () => {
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

    await expect(service.list(USER)).rejects.toMatchObject({ status: 503 });
    await expect(service.list(USER)).rejects.toMatchObject({ status: 503 });
    expect(prisma.kcpe_prep_modules.findMany).not.toHaveBeenCalled();
  });

  it('throws BadRequest when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.list(USER)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.kcpe_prep_modules.findMany).not.toHaveBeenCalled();
  });
});
