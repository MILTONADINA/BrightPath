import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SecondaryUniversityService } from './secondary-university.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('SecondaryUniversityService', () => {
  let service: SecondaryUniversityService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    guardians: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    university_applications: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    career_assessments: { findMany: jest.fn(), create: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecondaryUniversityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<SecondaryUniversityService>(
      SecondaryUniversityService,
    );
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // R5-02 — cross-tenant write IDOR on the bare-id update.
  describe('updateUniversityApplication (R5-02)', () => {
    it('uses route roles instead of an excluded assigned staff role', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.university_applications.findFirst.mockResolvedValue({
        student_id: 'peer-student',
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { role: 'student' },
        { role: 'nurse' },
      ]);
      mockPrisma.students.findFirst.mockResolvedValue(null);
      mockPrisma.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.updateUniversityApplication(
          userId,
          'peer-app',
          { status: 'accepted' },
          ['student'],
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.user_roles.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.university_applications.update).not.toHaveBeenCalled();
    });

    it('resolves the application tenant-scoped before updating', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.university_applications.findFirst.mockResolvedValue({
        student_id: 'stu-1',
      });
      // Staff caller: resolveRestrictedRoles returns admin, guard no-ops.
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.university_applications.update.mockResolvedValue({
        id: 'app-1',
        status: 'accepted',
      });

      await service.updateUniversityApplication(userId, 'app-1', {
        status: 'accepted',
        notes: 'ok',
      });

      expect(mockPrisma.university_applications.findFirst).toHaveBeenCalledWith(
        {
          where: { id: 'app-1', tenant_id: tenantId },
          select: { student_id: true },
        },
      );
      expect(mockPrisma.university_applications.update).toHaveBeenCalledWith({
        where: { id: 'app-1', tenant_id: 'tenant-1' },
        data: { status: 'accepted', notes: 'ok' },
      });
    });

    // R62 — within-tenant horizontal write IDOR: a STUDENT cannot overwrite a
    // peer's in-tenant application even after the tenant-scoped findFirst.
    it('forbids a STUDENT updating a non-owned in-tenant application', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.university_applications.findFirst.mockResolvedValue({
        student_id: 'other-student',
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      // Not their own students row, and no guardian link.
      mockPrisma.students.findFirst.mockResolvedValue(null);
      mockPrisma.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.updateUniversityApplication(userId, 'peer-app', {
          status: 'rejected',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.university_applications.update).not.toHaveBeenCalled();
    });

    it('allows a STUDENT updating their own application', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.university_applications.findFirst.mockResolvedValue({
        student_id: 'self-student',
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      // students.findFirst by {id, profile_id} resolves -> self.
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'self-student' });
      mockPrisma.university_applications.update.mockResolvedValue({
        id: 'own-app',
        status: 'submitted',
      });

      await service.updateUniversityApplication(userId, 'own-app', {
        status: 'submitted',
      });

      expect(mockPrisma.university_applications.update).toHaveBeenCalled();
    });

    // Mass-assignment: a STUDENT may edit notes on their own application but the
    // client-supplied admissions decision `status` must NOT reach the update —
    // only notes are patched, status stays staff-authored.
    it('drops a STUDENT-supplied status on their own application (notes only)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.university_applications.findFirst.mockResolvedValue({
        student_id: 'self-student',
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'self-student' });
      mockPrisma.university_applications.update.mockResolvedValue({
        id: 'own-app',
      });

      await service.updateUniversityApplication(userId, 'own-app', {
        status: 'accepted',
        notes: 'please admit me',
      });

      expect(mockPrisma.university_applications.update).toHaveBeenCalledWith({
        where: { id: 'own-app', tenant_id: 'tenant-1' },
        data: { notes: 'please admit me' },
      });
    });

    // Staff/counselor retains decision authority on update.
    it('keeps a staff-supplied status on update', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.university_applications.findFirst.mockResolvedValue({
        student_id: 'stu-1',
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.university_applications.update.mockResolvedValue({
        id: 'app-1',
      });

      await service.updateUniversityApplication(userId, 'app-1', {
        status: 'accepted',
        notes: 'admitted',
      });

      expect(mockPrisma.university_applications.update).toHaveBeenCalledWith({
        where: { id: 'app-1', tenant_id: 'tenant-1' },
        data: { status: 'accepted', notes: 'admitted' },
      });
    });

    it('throws NotFound and never updates a foreign-tenant application (IDOR)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // Cross-tenant row: tenant-scoped findFirst returns null.
      mockPrisma.university_applications.findFirst.mockResolvedValue(null);

      await expect(
        service.updateUniversityApplication(userId, 'foreign-app', {
          status: 'rejected',
        }),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.university_applications.update).not.toHaveBeenCalled();
    });

    it('throws Forbidden when the caller has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });

      await expect(
        service.updateUniversityApplication(userId, 'app-1', {
          status: 'accepted',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockPrisma.university_applications.findFirst,
      ).not.toHaveBeenCalled();
    });
  });

  // R5-18 — in-tenant horizontal IDOR for STUDENT/PARENT callers.
  describe('getUniversityApplications (R5-18)', () => {
    it('forbids a STUDENT caller who supplies a non-owned studentId', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      // Not their own students row, and no guardian link.
      mockPrisma.students.findFirst.mockResolvedValue(null);
      mockPrisma.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.getUniversityApplications(userId, 'other-student'),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockPrisma.university_applications.findMany,
      ).not.toHaveBeenCalled();
    });

    it('forbids a STUDENT/PARENT caller who supplies no studentId (would leak all)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'parent' }]);

      await expect(
        service.getUniversityApplications(userId, undefined),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockPrisma.university_applications.findMany,
      ).not.toHaveBeenCalled();
    });

    it('allows a STUDENT reading their own applications', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      // students.findFirst by {id, profile_id} resolves -> self.
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'self-student' });
      mockPrisma.university_applications.findMany.mockResolvedValue([]);

      await service.getUniversityApplications(userId, 'self-student');

      expect(mockPrisma.university_applications.findMany).toHaveBeenCalled();
    });

    it('lets staff (admin) read tenant-wide without a studentId', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.university_applications.findMany.mockResolvedValue([]);

      await service.getUniversityApplications(userId);

      // Staff are not forced to supply a studentId; the parent-child guard is a
      // no-op for them.
      expect(mockPrisma.university_applications.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: tenantId } }),
      );
    });

    it('clamps the student projection to a narrow select (no PII)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.university_applications.findMany.mockResolvedValue([]);

      await service.getUniversityApplications(userId);

      const arg = mockPrisma.university_applications.findMany.mock.calls[0][0];
      const students = arg.include.students;
      expect(students.include).toBeUndefined();
      expect(students.select).toEqual({
        id: true,
        first_name: true,
        last_name: true,
        admission_number: true,
        profiles: { select: { full_name: true } },
      });
      for (const banned of [
        'date_of_birth',
        'national_id',
        'guardian_name',
        'guardian_email',
        'guardian_phone',
      ]) {
        expect(students.select[banned]).toBeUndefined();
      }
    });
  });

  // R16-01 (sweep): the write method stamps the caller tenant onto a row
  // referencing a client-supplied student_id; the applications list join leaks
  // PII, so a foreign-tenant id must 404 before the write.
  describe('write-path FK guard (R16-01)', () => {
    it('createUniversityApplication rejects a foreign-tenant student_id', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createUniversityApplication(userId, {
          student_id: 'foreign-stu',
          university_name: 'X',
        } as any),
      ).rejects.toThrow('not found');
      expect(mockPrisma.university_applications.create).not.toHaveBeenCalled();
    });

    it('createUniversityApplication defaults to self (userId) for a staff caller', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // Staff caller: resolveRestrictedRoles -> admin, self-scope guard no-ops.
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      mockPrisma.university_applications.create.mockResolvedValue({
        id: 'ua-1',
      });

      const result = await service.createUniversityApplication(userId, {
        university_name: 'X',
      } as any);

      expect(result.id).toBe('ua-1');
      // No client student_id supplied -> no FK guard lookup.
      expect(mockPrisma.students.findFirst).not.toHaveBeenCalled();
    });
  });

  // R65 — within-tenant horizontal WRITE IDOR: the create path is the parallel
  // of the R64 update self-scope fix. A STUDENT cannot create an application on
  // a non-owned in-tenant peer's behalf even though the peer is tenant-valid.
  describe('createUniversityApplication self-scope (R65)', () => {
    it('uses route roles instead of an excluded assigned staff role', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { role: 'student' },
        { role: 'nurse' },
      ]);
      mockPrisma.students.findFirst
        .mockResolvedValueOnce({ id: 'peer-stu' })
        .mockResolvedValue(null);
      mockPrisma.guardians.findFirst.mockResolvedValue(null);

      await expect(
        (service.createUniversityApplication as any)(
          userId,
          {
            student_id: 'peer-stu',
            university_name: 'X',
            status: 'accepted',
          },
          ['student'],
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.user_roles.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.university_applications.create).not.toHaveBeenCalled();
    });

    it('forbids a STUDENT creating an application for a non-owned in-tenant student', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // assertStudentOwned passes (peer is in-tenant)...
      mockPrisma.students.findFirst.mockResolvedValueOnce({ id: 'peer-stu' });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      // ...but the self-scope guard: not their own students row, no guardian link.
      mockPrisma.students.findFirst.mockResolvedValue(null);
      mockPrisma.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.createUniversityApplication(userId, {
          student_id: 'peer-stu',
          university_name: 'X',
        } as any),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.university_applications.create).not.toHaveBeenCalled();
    });

    it('allows a STUDENT creating their own application', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      // assertStudentOwned + self-scope both resolve to the caller's own row.
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'self-stu' });
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      mockPrisma.university_applications.create.mockResolvedValue({
        id: 'own-ua',
      });

      const result = await service.createUniversityApplication(userId, {
        student_id: 'self-stu',
        university_name: 'X',
      } as any);

      expect(result.id).toBe('own-ua');
      expect(mockPrisma.university_applications.create).toHaveBeenCalled();
    });

    // Mass-assignment: a STUDENT cannot self-set the admissions decision on
    // create — the persisted status is forced to 'pending' regardless of body.
    it('forces a STUDENT-supplied status to pending on create', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'self-stu' });
      mockPrisma.university_applications.findFirst.mockResolvedValue(null);
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      mockPrisma.university_applications.create.mockResolvedValue({ id: 'ua' });

      await service.createUniversityApplication(userId, {
        student_id: 'self-stu',
        university_name: 'X',
        status: 'accepted',
      } as any);

      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
        where: { user_id: userId, tenant_id: tenantId },
      });
      expect(mockPrisma.university_applications.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ status: 'pending' }),
      });
    });

    // Staff/counselor may stamp an initial decision status on create.
    it('honors a staff-supplied status on create', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.university_applications.findFirst.mockResolvedValue(null);
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      mockPrisma.university_applications.create.mockResolvedValue({ id: 'ua' });

      await service.createUniversityApplication(userId, {
        student_id: 'stu-1',
        university_name: 'X',
        status: 'accepted',
      } as any);

      expect(mockPrisma.university_applications.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ status: 'accepted' }),
      });
    });
  });

  describe('createUniversityApplication replay identity', () => {
    it('returns the concurrent winner after an atomic same-id create race', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      const prior = {
        id: '00000000-0000-4000-8000-000000000301',
        tenant_id: tenantId,
        university_name: 'MIT',
      };
      mockPrisma.university_applications.create.mockRejectedValueOnce({
        code: 'P2002',
      });
      mockPrisma.university_applications.findFirst.mockResolvedValue(prior);

      const result = await service.createUniversityApplication(userId, {
        id: prior.id,
        student_id: 'stu-1',
        university_name: 'MIT',
        course: 'CS',
      } as any);

      expect(result).toEqual(prior);
      expect(mockPrisma.university_applications.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ id: prior.id, tenant_id: tenantId }),
      });
      expect(mockPrisma.university_applications.findFirst).toHaveBeenCalledWith(
        {
          where: { id: prior.id, tenant_id: tenantId },
        },
      );
    });

    it('preserves a later-cycle reapplication with a distinct replay id', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      mockPrisma.university_applications.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: '00000000-0000-4000-8000-000000000301' });
      mockPrisma.university_applications.create
        .mockResolvedValueOnce({ id: '00000000-0000-4000-8000-000000000301' })
        .mockResolvedValueOnce({ id: '00000000-0000-4000-8000-000000000302' });

      const first = await service.createUniversityApplication(
        userId,
        {
          id: '00000000-0000-4000-8000-000000000301',
          student_id: 'stu-1',
          university_name: 'MIT',
          program_applied: 'CS',
          application_date: '2026-01-10',
        },
        ['admin'],
      );
      const second = await service.createUniversityApplication(
        userId,
        {
          id: '00000000-0000-4000-8000-000000000302',
          student_id: 'stu-1',
          university_name: 'MIT',
          program_applied: 'CS',
          application_date: '2027-01-10',
        },
        ['admin'],
      );

      expect(first.id).toBe('00000000-0000-4000-8000-000000000301');
      expect(second.id).toBe('00000000-0000-4000-8000-000000000302');
      expect(mockPrisma.university_applications.create).toHaveBeenCalledTimes(
        2,
      );
      expect(
        mockPrisma.university_applications.create.mock.calls.map(
          ([arg]) => arg.data.application_date,
        ),
      ).toEqual([new Date('2026-01-10'), new Date('2027-01-10')]);
      expect(
        mockPrisma.university_applications.create.mock.calls.map(
          ([arg]) => arg.data.id,
        ),
      ).toEqual([
        '00000000-0000-4000-8000-000000000301',
        '00000000-0000-4000-8000-000000000302',
      ]);
    });
  });

  // Dead-UI parity: the portal posts country + program_applied (+ application_date)
  // — program_applied is the preferred source for the column and country persists.
  describe('createUniversityApplication portal payload mapping', () => {
    it('persists country, program_applied and application_date from the portal body', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.university_applications.findFirst.mockResolvedValue(null);
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      mockPrisma.university_applications.create.mockResolvedValue({
        id: 'ua-2',
      });

      await service.createUniversityApplication(userId, {
        student_id: 'stu-1',
        university_name: 'UoN',
        country: 'KE',
        program_applied: 'CS',
        application_date: '2026-01-01',
        status: 'drafting',
      } as any);

      expect(mockPrisma.university_applications.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          university_name: 'UoN',
          country: 'KE',
          program_applied: 'CS',
          application_date: new Date('2026-01-01'),
          status: 'drafting',
        }),
      });
    });

    it('prefers program_applied over the legacy course alias', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.university_applications.findFirst.mockResolvedValue(null);
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      mockPrisma.university_applications.create.mockResolvedValue({
        id: 'ua-3',
      });

      await service.createUniversityApplication(userId, {
        student_id: 'stu-1',
        university_name: 'UoN',
        program_applied: 'Law',
        course: 'CS',
      } as any);

      expect(mockPrisma.university_applications.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ program_applied: 'Law' }),
      });
    });
  });
});
