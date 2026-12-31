import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SecondarySubjectCombinationService } from './secondary-subject-combination.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('SecondarySubjectCombinationService', () => {
  let service: SecondarySubjectCombinationService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    students: { findFirst: jest.fn() },
    guardians: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    student_subject_combinations: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    academic_years: { findFirst: jest.fn() },
    subject_combinations: { findFirst: jest.fn() },
    tenants: { findUnique: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecondarySubjectCombinationService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<SecondarySubjectCombinationService>(
      SecondarySubjectCombinationService,
    );
    jest.clearAllMocks();
    // Default: caller is tenant-wide staff (SEC-F8-SIB: a staff row with no
    // school), so the learner/school guard admits it. IDOR tests below override
    // user_roles.findMany.
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    mockPrisma.guardians.findFirst.mockResolvedValue(null);
  });

  describe('getStudentSubjectRegistrations', () => {
    it('scopes to tenant and uses provided studentId', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findMany.mockResolvedValue([]);

      await service.getStudentSubjectRegistrations(userId, 'stu-1');

      expect(
        mockPrisma.student_subject_combinations.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId, student_id: 'stu-1' },
          orderBy: { enrolled_date: 'desc' },
          take: 100,
        }),
      );
    });

    it('resolves the caller profile to students.id when studentId is omitted', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'own-student' });
      mockPrisma.student_subject_combinations.findMany.mockResolvedValue([]);

      await service.getStudentSubjectRegistrations(userId);

      expect(
        mockPrisma.student_subject_combinations.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId, student_id: 'own-student' },
        }),
      );
      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
        where: {
          profile_id: userId,
          tenant_id: tenantId,
          deleted_at: null,
        },
        select: { id: true },
      });
    });

    it('throws ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.getStudentSubjectRegistrations(userId),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('registerSubjectCombination', () => {
    it('registers successfully when no existing registration', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.subject_combinations.findFirst.mockResolvedValue({
        id: 'combo-1',
      });
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue(null);
      mockPrisma.student_subject_combinations.create.mockResolvedValue({
        id: 'ssc-1',
      });

      const result = await service.registerSubjectCombination(userId, {
        combination_id: 'combo-1',
        student_id: 'stu-1',
      } as any);

      expect(result.id).toBe('ssc-1');
      expect(
        mockPrisma.student_subject_combinations.create,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            student_id: 'stu-1',
            combination_id: 'combo-1',
            academic_year_id: 'ay-1',
            status: 'active',
          }),
        }),
      );
    });

    it('uses provided academic_year_id instead of looking up active year', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.subject_combinations.findFirst.mockResolvedValue({
        id: 'combo-1',
      });
      // Provided academic_year_id is now tenant-validated via the FK guard, so
      // findFirst resolves the supplied id rather than looking up the active year.
      mockPrisma.academic_years.findFirst.mockResolvedValue({
        id: 'custom-ay',
      });
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue(null);
      mockPrisma.student_subject_combinations.create.mockResolvedValue({
        id: 'ssc-2',
      });

      await service.registerSubjectCombination(userId, {
        combination_id: 'combo-1',
        academic_year_id: 'custom-ay',
      } as any);

      // The active-year lookup ({ is_current: true }) is skipped; only the FK
      // guard queries academic_years (by the supplied id).
      expect(mockPrisma.academic_years.findFirst).not.toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ is_current: true }),
        }),
      );
      expect(mockPrisma.academic_years.findFirst).toHaveBeenCalledWith({
        where: { id: 'custom-ay', tenant_id: tenantId },
        select: { id: true },
      });
      expect(
        mockPrisma.student_subject_combinations.create,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ academic_year_id: 'custom-ay' }),
        }),
      );
    });

    // R16-01 (sweep): when a client supplies student_id, a foreign-tenant id
    // must 404 before the (student_id, combination_id) upsert/create.
    it('R16-01: rejects a foreign-tenant student_id and never creates', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.registerSubjectCombination(userId, {
          combination_id: 'combo-1',
          student_id: 'foreign-stu',
        } as any),
      ).rejects.toThrow('not found');
      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-stu', tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      });
      expect(
        mockPrisma.student_subject_combinations.create,
      ).not.toHaveBeenCalled();
    });

    // Client-FK-on-write: a foreign-tenant combination_id (required not-null FK)
    // must 404 before the create, since Prisma bypasses RLS.
    it('rejects a foreign-tenant combination_id and never creates', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 'own-student',
        organization_id: 'school-a',
      });
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue(null);
      mockPrisma.subject_combinations.findFirst.mockResolvedValue(null);

      await expect(
        service.registerSubjectCombination(userId, {
          combination_id: 'foreign-combo',
        } as any),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.subject_combinations.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'foreign-combo',
          tenant_id: tenantId,
          AND: [
            {
              OR: [
                { organization_id: { in: ['school-a'] } },
                { organization_id: null },
              ],
            },
          ],
        },
        select: { id: true },
      });
      expect(
        mockPrisma.student_subject_combinations.create,
      ).not.toHaveBeenCalled();
    });

    // Horizontal IDOR (register): a STUDENT/PARENT caller may not register a peer's
    // student_id. validateParentChildAccess sees students.findFirst (self) === null
    // and guardians.findFirst (linkage) === null, so it 403s before any create.
    it('IDOR: rejects a STUDENT registering an in-tenant peer student_id and never creates', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      // assertStudentOwned (tenant-membership only) PASSES — the peer is in-tenant.
      // The ownership self-check (where.profile_id == caller) must miss → 403.
      mockPrisma.students.findFirst.mockImplementation(({ where }: any) =>
        Promise.resolve(where.profile_id ? null : { id: where.id }),
      );

      await expect(
        service.registerSubjectCombination(userId, {
          combination_id: 'combo-1',
          student_id: 'peer-stu',
        } as any),
      ).rejects.toThrow(/own children/i);
      expect(
        mockPrisma.student_subject_combinations.create,
      ).not.toHaveBeenCalled();
    });

    it('IDOR: allows a STUDENT registering their OWN student_id', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // assertStudentOwned (tenant) + validateParentChildAccess self-check both
      // resolve the caller's own students row.
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'own-stu' });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.subject_combinations.findFirst.mockResolvedValue({
        id: 'combo-1',
      });
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue(null);
      mockPrisma.student_subject_combinations.create.mockResolvedValue({
        id: 'ssc-own',
      });

      const result = await service.registerSubjectCombination(userId, {
        combination_id: 'combo-1',
        student_id: 'own-stu',
      } as any);

      expect(result.id).toBe('ssc-own');
      expect(mockPrisma.student_subject_combinations.create).toHaveBeenCalled();
    });

    it('throws ConflictException when already registered', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue({
        id: 'existing-1',
      });

      await expect(
        service.registerSubjectCombination(userId, {
          combination_id: 'combo-1',
        } as any),
      ).rejects.toThrow(ConflictException);
    });

    it('throws ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.registerSubjectCombination(userId, {
          combination_id: 'c1',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('withdrawSubjectCombination', () => {
    it('uses route roles instead of an excluded assigned staff role', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue({
        id: 'reg-peer',
        tenant_id: tenantId,
        student_id: 'peer-stu',
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { role: 'student' },
        { role: 'nurse' },
      ]);
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        (service.withdrawSubjectCombination as any)(
          userId,
          { registration_id: 'reg-peer' },
          ['student'],
        ),
      ).rejects.toThrow(/own children/i);
      expect(mockPrisma.user_roles.findMany).not.toHaveBeenCalled();
      expect(
        mockPrisma.student_subject_combinations.update,
      ).not.toHaveBeenCalled();
    });

    it('withdraws an existing registration', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue({
        id: 'reg-1',
        tenant_id: tenantId,
      });
      mockPrisma.student_subject_combinations.update.mockResolvedValue({
        id: 'reg-1',
        status: 'withdrawn',
      });

      const result = await service.withdrawSubjectCombination(userId, {
        registration_id: 'reg-1',
        reason: 'Changed mind',
      } as any);

      expect(result.status).toBe('withdrawn');
      expect(
        mockPrisma.student_subject_combinations.update,
      ).toHaveBeenCalledWith({
        where: { id: 'reg-1' },
        data: expect.objectContaining({
          status: 'withdrawn',
          change_reason: 'Changed mind',
        }),
      });
    });

    it('defaults reason to "Withdrawn by user" when not provided', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue({
        id: 'reg-2',
        tenant_id: tenantId,
      });
      mockPrisma.student_subject_combinations.update.mockResolvedValue({
        id: 'reg-2',
        status: 'withdrawn',
      });

      await service.withdrawSubjectCombination(userId, {
        registration_id: 'reg-2',
      } as any);

      expect(
        mockPrisma.student_subject_combinations.update,
      ).toHaveBeenCalledWith({
        where: { id: 'reg-2' },
        data: expect.objectContaining({ change_reason: 'Withdrawn by user' }),
      });
    });

    // Horizontal IDOR (withdraw): a STUDENT/PARENT may not withdraw a peer's
    // registration by enumerating its tenant-scoped id. The guard runs on the
    // looked-up registration.student_id; self/linkage both miss → 403, no update.
    it('IDOR: rejects a STUDENT withdrawing a peer registration and never updates', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue({
        id: 'reg-peer',
        tenant_id: tenantId,
        student_id: 'peer-stu',
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.withdrawSubjectCombination(userId, {
          registration_id: 'reg-peer',
        } as any),
      ).rejects.toThrow(/own children/i);
      expect(
        mockPrisma.student_subject_combinations.update,
      ).not.toHaveBeenCalled();
    });

    it('IDOR: allows a STUDENT withdrawing their OWN registration', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue({
        id: 'reg-own',
        tenant_id: tenantId,
        student_id: 'own-stu',
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'own-stu' });
      mockPrisma.student_subject_combinations.update.mockResolvedValue({
        id: 'reg-own',
        status: 'withdrawn',
      });

      const result = await service.withdrawSubjectCombination(userId, {
        registration_id: 'reg-own',
      } as any);

      expect(result.status).toBe('withdrawn');
      expect(mockPrisma.student_subject_combinations.update).toHaveBeenCalled();
    });

    it('throws NotFoundException when registration does not exist', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue(null);

      await expect(
        service.withdrawSubjectCombination(userId, {
          registration_id: 'nonexistent',
        } as any),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.withdrawSubjectCombination(userId, {
          registration_id: 'r1',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('enrolled_date is tenant-local (@db.Date off-by-one lock)', () => {
    afterEach(() => jest.useRealTimers());

    it('stores UTC-midnight of the UTC+3 local day, not the raw instant', async () => {
      // 2026-07-19T22:30:00Z is already 2026-07-20 in Africa/Nairobi (UTC+3).
      jest.useFakeTimers().setSystemTime(new Date('2026-07-19T22:30:00Z'));
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue(null);
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.subject_combinations.findFirst.mockResolvedValue({
        id: 'comb-1',
      });
      mockPrisma.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      mockPrisma.student_subject_combinations.create.mockResolvedValue({
        id: 'reg-1',
      });

      await service.registerSubjectCombination(userId, {
        combination_id: 'comb-1',
        academic_year_id: 'ay-1',
      } as any);

      const written = mockPrisma.student_subject_combinations.create.mock
        .calls[0][0].data.enrolled_date as Date;
      expect(written.toISOString()).toBe('2026-07-20T00:00:00.000Z');
    });
  });

  // The DB unique key is @@unique([student_id, academic_year_id]) — NOT
  // combination_id — so the combination-level "already registered" check does
  // not cover a SECOND combination in the same year. These lock the year-level
  // guard, the cross-tenant academic-year FK guard, and the P2002 fallback, all
  // of which otherwise surface to the student as a raw 500.
  describe('academic-year uniqueness and cross-tenant FK guards', () => {
    it('409s a different combination in a year the student already occupies', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.student_subject_combinations.findFirst
        // No ACTIVE row for this combination…
        .mockResolvedValueOnce(null)
        // …but the (student_id, academic_year_id) unique key is already taken.
        .mockResolvedValueOnce({ id: 'ssc-existing' });

      await expect(
        service.registerSubjectCombination(userId, {
          combination_id: 'combo-2',
        } as any),
      ).rejects.toThrow(ConflictException);

      const yearDupQuery =
        mockPrisma.student_subject_combinations.findFirst.mock.calls[1][0];
      expect(yearDupQuery.where).toEqual({
        tenant_id: tenantId,
        student_id: 'own-stu',
        academic_year_id: 'ay-1',
      });
      // Status-agnostic on purpose: a withdrawn row still holds the unique key.
      expect(yearDupQuery.where.status).toBeUndefined();
      expect(
        mockPrisma.student_subject_combinations.create,
      ).not.toHaveBeenCalled();
    });

    it('carries the actionable "withdraw it first" remedy in the year-level 409', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.student_subject_combinations.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'ssc-existing' });

      await expect(
        service.registerSubjectCombination(userId, {
          combination_id: 'combo-2',
        } as any),
      ).rejects.toThrow(/withdraw it first/i);
    });

    it('404s a foreign-tenant academic_year_id and never creates', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue(null);
      mockPrisma.subject_combinations.findFirst.mockResolvedValue({
        id: 'combo-1',
      });
      // Prisma bypasses RLS: the client-supplied FK is not in this tenant.
      mockPrisma.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        service.registerSubjectCombination(userId, {
          combination_id: 'combo-1',
          academic_year_id: 'foreign-ay',
        } as any),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.registerSubjectCombination(userId, {
          combination_id: 'combo-1',
          academic_year_id: 'foreign-ay',
        } as any),
      ).rejects.toThrow('Academic year not found');

      expect(mockPrisma.academic_years.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-ay', tenant_id: tenantId },
        select: { id: true },
      });
      expect(
        mockPrisma.student_subject_combinations.create,
      ).not.toHaveBeenCalled();
    });

    it('translates a P2002 race on create into a 409 instead of a 500', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue(null);
      mockPrisma.subject_combinations.findFirst.mockResolvedValue({
        id: 'combo-1',
      });
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      // Two concurrent registrations both passed the pre-checks.
      mockPrisma.student_subject_combinations.create.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('unique violation', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      const error: unknown = await service
        .registerSubjectCombination(userId, {
          combination_id: 'combo-1',
          academic_year_id: 'ay-1',
        } as any)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as Error).message).toBe(
        'Student already has a subject combination for this academic year',
      );
    });

    it('rethrows a non-P2002 database failure unchanged rather than masking it as a 409', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue(null);
      mockPrisma.subject_combinations.findFirst.mockResolvedValue({
        id: 'combo-1',
      });
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      // An FK violation must not be reported to the student as "already
      // registered" — that would hide a genuinely broken write.
      const fkError = new Prisma.PrismaClientKnownRequestError(
        'foreign key constraint failed',
        { code: 'P2003', clientVersion: 'test' },
      );
      mockPrisma.student_subject_combinations.create.mockRejectedValueOnce(
        fkError,
      );

      const error: unknown = await service
        .registerSubjectCombination(userId, {
          combination_id: 'combo-1',
          academic_year_id: 'ay-1',
        } as any)
        .catch((e: unknown) => e);

      expect(error).toBe(fkError);
      expect(error).not.toBeInstanceOf(ConflictException);
    });
  });
});
