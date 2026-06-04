import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { StudentsProfileService } from './students-profile.service';
import { PrismaService } from '../prisma/prisma.service';

describe('StudentsProfileService — parent-child access (audit #19)', () => {
  let service: StudentsProfileService;
  let prisma: {
    students: { findFirst: jest.Mock };
    guardians: { findFirst: jest.Mock };
  };

  const tenant = 'tenant-1';
  const parentCaller = { userId: 'parent-1', roles: ['parent'] };
  const adminCaller = { userId: 'admin-1', roles: ['admin'] };

  beforeEach(async () => {
    prisma = {
      students: { findFirst: jest.fn() },
      guardians: { findFirst: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentsProfileService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(StudentsProfileService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getByProfile', () => {
    it('blocks a PARENT not linked to the resolved student', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-9' });
      prisma.guardians.findFirst.mockResolvedValue(null); // not linked
      await expect(
        service.getByProfile('profile-9', tenant, parentCaller),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows a PARENT linked to the resolved student', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
      prisma.guardians.findFirst.mockResolvedValue({ id: 'g1' }); // linked
      const result = await service.getByProfile(
        'profile-1',
        tenant,
        parentCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
    });

    it('does not check linkage for staff callers (admin)', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
      const result = await service.getByProfile(
        'profile-1',
        tenant,
        adminCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });

    it('skips linkage check when no student is found (returns null)', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      const result = await service.getByProfile(
        'missing',
        tenant,
        parentCaller,
      );
      expect(result).toBeNull();
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });

    it('skips linkage check when no caller context is supplied', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
      const result = await service.getByProfile('profile-1', tenant);
      expect(result).toEqual({ id: 'student-1' });
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('getByProfileWithEnrollments', () => {
    it('blocks a PARENT not linked to the resolved student', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-9' });
      prisma.guardians.findFirst.mockResolvedValue(null);
      await expect(
        service.getByProfileWithEnrollments('profile-9', tenant, parentCaller),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows a linked PARENT', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
      prisma.guardians.findFirst.mockResolvedValue({ id: 'g1' });
      const result = await service.getByProfileWithEnrollments(
        'profile-1',
        tenant,
        parentCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
    });

    it('returns null without a linkage check when no student found', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      const result = await service.getByProfileWithEnrollments(
        'missing',
        tenant,
        parentCaller,
      );
      expect(result).toBeNull();
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('getStudentIdByProfile', () => {
    it('blocks a PARENT not linked to the resolved student', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-9' });
      prisma.guardians.findFirst.mockResolvedValue(null);
      await expect(
        service.getStudentIdByProfile('profile-9', tenant, parentCaller),
      ).rejects.toThrow(ForbiddenException);
    });

    it('returns { id } for a linked PARENT', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
      prisma.guardians.findFirst.mockResolvedValue({ id: 'g1' });
      const result = await service.getStudentIdByProfile(
        'profile-1',
        tenant,
        parentCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
    });

    it('returns null without a linkage check when no student found', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      const result = await service.getStudentIdByProfile(
        'missing',
        tenant,
        parentCaller,
      );
      expect(result).toBeNull();
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });
  });
});
