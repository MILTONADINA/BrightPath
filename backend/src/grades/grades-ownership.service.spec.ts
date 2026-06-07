import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { GradesOwnershipService } from './grades-ownership.service';
import { PrismaService } from '../prisma/prisma.service';

const T = 'tenant-1';

describe('GradesOwnershipService', () => {
  let service: GradesOwnershipService;
  let prisma: { grades: { findFirst: jest.Mock; count: jest.Mock } };

  beforeEach(async () => {
    prisma = { grades: { findFirst: jest.fn(), count: jest.fn() } };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesOwnershipService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(GradesOwnershipService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('assertCanMutate', () => {
    it('allows the grade creator', async () => {
      prisma.grades.findFirst.mockResolvedValue({ entered_by: 'me' });
      await expect(
        service.assertCanMutate('g1', T, 'me', ['teacher']),
      ).resolves.toBeUndefined();
    });

    it('forbids a non-creator teacher', async () => {
      prisma.grades.findFirst.mockResolvedValue({ entered_by: 'other' });
      await expect(
        service.assertCanMutate('g1', T, 'me', ['teacher']),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows a privileged role without checking ownership', async () => {
      await expect(
        service.assertCanMutate('g1', T, 'me', ['admin']),
      ).resolves.toBeUndefined();
      expect(prisma.grades.findFirst).not.toHaveBeenCalled();
    });

    it('no-op when no userId is supplied (internal call)', async () => {
      await expect(service.assertCanMutate('g1', T)).resolves.toBeUndefined();
      expect(prisma.grades.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('assertCanMutateMany', () => {
    it('forbids when any grade was entered by someone else', async () => {
      prisma.grades.count.mockResolvedValue(2);
      await expect(
        service.assertCanMutateMany(['g1', 'g2'], T, 'me', ['teacher']),
      ).rejects.toThrow('grades you entered');
      expect(prisma.grades.count.mock.calls[0][0].where).toMatchObject({
        entered_by: { not: 'me' },
      });
    });

    it('allows when the teacher entered all of them', async () => {
      prisma.grades.count.mockResolvedValue(0);
      await expect(
        service.assertCanMutateMany(['g1'], T, 'me', ['teacher']),
      ).resolves.toBeUndefined();
    });

    it('no-op for an empty id list or privileged role', async () => {
      await expect(
        service.assertCanMutateMany([], T, 'me', ['teacher']),
      ).resolves.toBeUndefined();
      await expect(
        service.assertCanMutateMany(['g1'], T, 'me', ['principal']),
      ).resolves.toBeUndefined();
      expect(prisma.grades.count).not.toHaveBeenCalled();
    });
  });
});
