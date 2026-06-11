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

  /**
   * The service's own lookup queries `where.profile_id` (no `id`), while the
   * self-access check inside validateParentChildAccess queries
   * `where: { id, profile_id: userId }`. This helper returns the resolved
   * student only for the service lookup and null for the self-check, modelling
   * a non-self (parent) caller — so the existing parent-link behaviour holds.
   */
  const resolveStudentForServiceOnly = (student: { id: string } | null) =>
    jest
      .fn()
      .mockImplementation(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve('id' in where ? null : student),
      );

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
      prisma.students.findFirst = resolveStudentForServiceOnly({
        id: 'student-9',
      });
      prisma.guardians.findFirst.mockResolvedValue(null); // not linked
      await expect(
        service.getByProfile('profile-9', tenant, parentCaller),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows a PARENT linked to the resolved student', async () => {
      prisma.students.findFirst = resolveStudentForServiceOnly({
        id: 'student-1',
      });
      prisma.guardians.findFirst.mockResolvedValue({ id: 'g1' }); // linked
      const result = await service.getByProfile(
        'profile-1',
        tenant,
        parentCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
      expect(prisma.guardians.findFirst).toHaveBeenCalled();
    });

    it('allows a STUDENT reading their OWN record without a guardian link', async () => {
      // Both the service lookup and the self-check resolve the same student row
      // owned by this auth user (profile_id == userId) -> self access allowed.
      prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
      const studentCaller = { userId: 'student-auth-1', roles: ['student'] };
      const result = await service.getByProfile(
        'student-auth-1',
        tenant,
        studentCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
      // Self-ownership short-circuits before any guardian-link lookup.
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
    });

    it('blocks a STUDENT reading a DIFFERENT student record', async () => {
      // Service resolves another student (profile lookup), but the self-check
      // (where.id present) finds no row owned by this user, and the student is
      // not a guardian -> denied.
      prisma.students.findFirst = resolveStudentForServiceOnly({
        id: 'other-student',
      });
      prisma.guardians.findFirst.mockResolvedValue(null);
      const studentCaller = { userId: 'student-auth-1', roles: ['student'] };
      await expect(
        service.getByProfile('other-profile', tenant, studentCaller),
      ).rejects.toThrow(ForbiddenException);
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
      prisma.students.findFirst = resolveStudentForServiceOnly({
        id: 'student-9',
      });
      prisma.guardians.findFirst.mockResolvedValue(null);
      await expect(
        service.getByProfileWithEnrollments('profile-9', tenant, parentCaller),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows a linked PARENT', async () => {
      prisma.students.findFirst = resolveStudentForServiceOnly({
        id: 'student-1',
      });
      prisma.guardians.findFirst.mockResolvedValue({ id: 'g1' });
      const result = await service.getByProfileWithEnrollments(
        'profile-1',
        tenant,
        parentCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
      expect(prisma.guardians.findFirst).toHaveBeenCalled();
    });

    it('allows a STUDENT reading their OWN record (self) without a guardian link', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
      const studentCaller = { userId: 'student-auth-1', roles: ['student'] };
      const result = await service.getByProfileWithEnrollments(
        'student-auth-1',
        tenant,
        studentCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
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
      prisma.students.findFirst = resolveStudentForServiceOnly({
        id: 'student-9',
      });
      prisma.guardians.findFirst.mockResolvedValue(null);
      await expect(
        service.getStudentIdByProfile('profile-9', tenant, parentCaller),
      ).rejects.toThrow(ForbiddenException);
    });

    it('returns { id } for a linked PARENT', async () => {
      prisma.students.findFirst = resolveStudentForServiceOnly({
        id: 'student-1',
      });
      prisma.guardians.findFirst.mockResolvedValue({ id: 'g1' });
      const result = await service.getStudentIdByProfile(
        'profile-1',
        tenant,
        parentCaller,
      );
      expect(result).toEqual({ id: 'student-1' });
      expect(prisma.guardians.findFirst).toHaveBeenCalled();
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
