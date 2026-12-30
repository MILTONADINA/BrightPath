import { Test, TestingModule } from '@nestjs/testing';
import { openPeriodReads } from '../enrolment-create/enrolment-period.spec-helper';
import {
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { EnrollmentsService } from './enrollments.service';
import { EnrollmentsQueryService } from './enrollments-query.service';
import { EnrollmentsListsService } from './enrollments-lists.service';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { EnrollmentsBulkService } from './enrollments-bulk.service';
import { EnrollmentsPromotionsService } from './enrollments-promotions.service';
import { buildPromotionInserts } from './enrollment-promotion-partition';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

/** Tenant-wide principal: the school predicate is empty (INV-TENANCY-013). */
const ALL_SCHOOLS = { tenantWide: true, organizationIds: [] };
const ALL_READER = {
  userId: 'u1',
  organizationScope: ALL_SCHOOLS,
  authorizedRoleRows: [{ role: 'admin', organization_id: null }],
};

/** INV-TENANCY-013: the route's `studentReadScopeWhere(req)` for a school-1 reader. */
const READ_SCOPE = { organization_id: { in: ['school-1'] } };
const READ_RELATION = {
  is: { tenant_id: 'tenant-1', deleted_at: null, ...READ_SCOPE },
};

/** PROFILE-R2 3b: a published policy v1 (enrolment-prerequisite-policy.helper.ts). */
const PUBLISHED_PREREQUISITE_POLICY = {
  id: 'policy-v1',
  configuration: { prerequisite_kinds: ['admission_decision'] },
};

describe('EnrollmentsService', () => {
  let service: EnrollmentsService;

  const mockPrismaService: any = {
    organizations: openPeriodReads().organizations,
    $executeRaw: jest.fn().mockResolvedValue(0),
    student_enrollments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      updateManyAndReturn: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    enrolment_prerequisite_policy_versions: { findFirst: jest.fn() },
    class_sections: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    grade_levels: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    academic_years: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    $transaction: jest.fn((fn: any) => fn(mockPrismaService)),
  };

  // Default tenant-target validator (R7-25): echo back the requested ids so
  // every supplied section/grade resolves as in-tenant; tests that exercise the
  // cross-tenant reject path override these with a short/empty array.
  const echoIds = ({ where }: any) =>
    Promise.resolve((where.id.in as string[]).map((id) => ({ id })));
  // Learner rows carry the status the promotion gate reads (PROFILE-R2 3b).
  const activeStudentsEcho = ({ where }: any) =>
    Promise.resolve(
      (where.id.in as string[]).map((id) => ({
        id,
        current_status: 'active',
      })),
    );
  // PROFILE-R2 3b: a promotion transaction also reads the published policy and
  // each learner's status. Test-specific keys in `tx` win over these defaults.
  const withPromotionGate = (tx: any) => ({
    ...openPeriodReads(),
    enrolment_prerequisite_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(PUBLISHED_PREREQUISITE_POLICY),
    },
    students: { findMany: jest.fn(activeStudentsEcho) },
    ...tx,
  });
  const withUnlimitedPromotionCapacity = (tx: any) => ({
    ...withPromotionGate(tx),
    class_sections: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'promotion-target', capacity: null }]),
    },
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnrollmentsService,
        EnrollmentsQueryService,
        EnrollmentsListsService,
        EnrollmentsMutationsService,
        EnrollmentsBulkService,
        EnrollmentsPromotionsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: AuditService,
          useValue: {
            log: jest.fn(),
            logAwait: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get<EnrollmentsService>(EnrollmentsService);
    // Promotion targets default to valid in-tenant rows (assertTargetInTenant);
    // individual tests override to exercise the cross-tenant reject path.
    mockPrismaService.class_sections.findFirst.mockResolvedValue({
      id: 'cs-t',
      classes: { organization_id: 'org-t' },
    });
    mockPrismaService.grade_levels.findFirst.mockResolvedValue({ id: 'gl-t' });
    mockPrismaService.class_sections.findMany.mockImplementation(echoIds);
    mockPrismaService.grade_levels.findMany.mockImplementation(echoIds);
    // R18-04 / R18-05: bulk + promotion FK guard (assertBulkEnrollmentTargetsInTenant)
    // validates student/section/grade/year via findMany — default echoes the
    // supplied ids so every FK resolves as in-tenant; cross-tenant reject tests
    // override a specific findMany with a short/empty array.
    mockPrismaService.students.findMany.mockImplementation(activeStudentsEcho);
    mockPrismaService.academic_years.findMany.mockImplementation(echoIds);
    // PROFILE-R2 3b: promotion reads the published prerequisite policy and each
    // learner's status before any claim. Default: a published policy and active
    // learners; the refusal tests override these.
    mockPrismaService.enrolment_prerequisite_policy_versions.findFirst.mockResolvedValue(
      PUBLISHED_PREREQUISITE_POLICY,
    );
    // R9-02: single-create / transfer FK guard defaults — every supplied
    // student/section/grade/year resolves as in-tenant; the cross-tenant reject
    // tests below override a specific findFirst with null.
    mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-t' });
    mockPrismaService.academic_years.findFirst.mockResolvedValue({
      id: 'ay-t',
      status: 'active',
      end_date: new Date('2099-12-31'),
    });
    // Restore the canonical pass-through $transaction before every test: some
    // bulk-enroll tests reassign it to a stripped tx inside their own body, and
    // that mutation would otherwise leak into later tests (e.g. the capacity-
    // gated single create now runs inside a $transaction).
    mockPrismaService.$transaction = jest.fn((fn: any) =>
      fn(mockPrismaService),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return enrollments for a tenant', async () => {
      const mockEnrollments = [
        {
          id: 'enroll-1',
          tenant_id: 'tenant-1',
          student_id: 'student-1',
          status: 'enrolled',
          students: {
            id: 'student-1',
            first_name: 'John',
            last_name: 'Doe',
            admission_number: 'ADM001',
          },
          class_sections: {
            id: 'class-1',
            name: 'Form 1A',
            grade_levels: { id: 'grade-1', name: 'Form 1' },
          },
        },
      ];
      mockPrismaService.student_enrollments.findMany.mockResolvedValue(
        mockEnrollments,
      );
      mockPrismaService.student_enrollments.count.mockResolvedValue(1);

      const result = await service.findAll('tenant-1', ALL_READER);

      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            deleted_at: null,
            students: { is: { tenant_id: 'tenant-1', deleted_at: null } },
          },
        }),
      );
    });

    it('should apply class section filter when provided', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);

      await service.findAll('tenant-1', ALL_READER, {
        classSectionId: 'class-1',
      });

      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            class_section_id: 'class-1',
            deleted_at: null,
            students: { is: { tenant_id: 'tenant-1', deleted_at: null } },
          },
        }),
      );
    });

    it('should apply status filter when provided', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);

      await service.findAll('tenant-1', ALL_READER, { status: 'withdrawn' });

      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            status: 'withdrawn',
            deleted_at: null,
            students: { is: { tenant_id: 'tenant-1', deleted_at: null } },
          },
        }),
      );
    });

    it('should apply academicYearId filter when provided', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);

      await service.findAll('tenant-1', ALL_READER, {
        academicYearId: 'ay-7',
      });

      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            academic_year_id: 'ay-7',
            deleted_at: null,
            students: { is: { tenant_id: 'tenant-1', deleted_at: null } },
          },
        }),
      );
    });

    it('should clamp limit to a maximum of 100 to prevent unbounded rows', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);

      const result = await service.findAll('tenant-1', ALL_READER, {
        limit: 100000,
      });

      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(expect.objectContaining({ take: 100, skip: 0 }));
      expect(result.meta.limit).toBe(100);
    });

    it('should floor limit at 1 when a non-positive limit is supplied', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);

      await service.findAll('tenant-1', ALL_READER, { limit: 0 });

      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(expect.objectContaining({ take: 1 }));
    });

    it('should honour an in-range limit and compute skip from page', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);

      await service.findAll('tenant-1', ALL_READER, { page: 3, limit: 10 });

      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(expect.objectContaining({ take: 10, skip: 20 }));
    });

    it('should floor page at 1 when a non-positive page is supplied', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);

      await service.findAll('tenant-1', ALL_READER, { page: 0, limit: 10 });

      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(expect.objectContaining({ skip: 0 }));
    });
  });

  describe('findOne', () => {
    it('should return an enrollment by id and tenant', async () => {
      const mockEnrollment = {
        id: 'enroll-1',
        tenant_id: 'tenant-1',
        student_id: 'student-1',
        status: 'enrolled',
      };
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(
        mockEnrollment,
      );

      const result = await service.findOne('tenant-1', READ_SCOPE, 'enroll-1');

      expect(result).toEqual(mockEnrollment);
      expect(
        mockPrismaService.student_enrollments.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'enroll-1',
            tenant_id: 'tenant-1',
            deleted_at: null,
            students: READ_RELATION,
          },
        }),
      );
    });

    it('should throw NotFoundException when enrollment not found', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);

      await expect(
        service.findOne('tenant-1', READ_SCOPE, 'nonexistent'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should create a new enrollment with status enrolled', async () => {
      const createData = {
        student_id: 'student-1',
        class_section_id: 'class-1',
        grade_level_id: 'grade-1',
        academic_year_id: 'year-1',
        tenant_id: 'tenant-1',
      };
      const mockCreated = { id: 'enroll-1', ...createData, status: 'enrolled' };
      mockPrismaService.student_enrollments.create.mockResolvedValue(
        mockCreated,
      );

      const result = await service.create(createData);

      expect(result.status).toBe('enrolled');
      expect(mockPrismaService.student_enrollments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'enrolled',
            tenant_id: 'tenant-1',
          }),
        }),
      );
      // R9-02: the create must be gated by a tenant-scoped student lookup.
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'student-1',
            tenant_id: 'tenant-1',
            deleted_at: null,
          }),
        }),
      );
    });

    // R33 concurrency backstop: the checkExisting → create pre-check is
    // non-atomic, so a partial unique index enforces the natural key at the DB.
    // When the loser of a concurrent create hits it (P2002), the service must
    // return the winner's row idempotently — not surface a 5xx or duplicate.
    it('returns the winner row when a concurrent create loses the unique race (P2002)', async () => {
      const createData = {
        student_id: 'student-1',
        class_section_id: 'class-1',
        grade_level_id: 'grade-1',
        academic_year_id: 'year-1',
        tenant_id: 'tenant-1',
      };
      const winner = { id: 'enroll-winner', ...createData, status: 'enrolled' };
      // First checkExisting → null (nothing yet); after the P2002, the second
      // checkExisting → the row the winning request inserted.
      mockPrismaService.student_enrollments.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(winner);
      mockPrismaService.student_enrollments.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      const result = await service.create(createData);

      expect(result).toEqual(winner);
    });

    // R9-02 regression: a cross-tenant student_id must 404 BEFORE the write.
    it('rejects a foreign student_id without creating the enrollment', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.create({
          student_id: 'foreign-student',
          class_section_id: 'class-1',
          grade_level_id: 'grade-1',
          academic_year_id: 'year-1',
          tenant_id: 'tenant-1',
        }),
      ).rejects.toThrow(NotFoundException);
      expect(
        mockPrismaService.student_enrollments.create,
      ).not.toHaveBeenCalled();
    });

    // R9-02 regression: a cross-tenant class_section_id must 404 too.
    it('rejects a foreign class_section_id without creating the enrollment', async () => {
      mockPrismaService.class_sections.findFirst.mockResolvedValue(null);

      await expect(
        service.create({
          student_id: 'student-1',
          class_section_id: 'foreign-section',
          grade_level_id: 'grade-1',
          academic_year_id: 'year-1',
          tenant_id: 'tenant-1',
        }),
      ).rejects.toThrow(NotFoundException);
      expect(
        mockPrismaService.student_enrollments.create,
      ).not.toHaveBeenCalled();
    });

    it('rejects a section paired with another in-tenant grade level', async () => {
      mockPrismaService.class_sections.findFirst.mockResolvedValue({
        id: 'class-1',
        grade_level_id: 'grade-on-section',
        academic_year_id: 'year-1',
      });

      await expect(
        service.create({
          student_id: 'student-1',
          class_section_id: 'class-1',
          grade_level_id: 'different-valid-grade',
          academic_year_id: 'year-1',
          tenant_id: 'tenant-1',
        }),
      ).rejects.toThrow(
        'Class section does not belong to the supplied grade level',
      );
      expect(
        mockPrismaService.student_enrollments.create,
      ).not.toHaveBeenCalled();
    });

    // Capacity: a section at class_sections.capacity must reject a new
    // enrolment (recount-then-block) — the tenant/idempotency guards never
    // bound the roster.
    it('rejects enrolling into a section that is at full capacity', async () => {
      mockPrismaService.class_sections.findFirst.mockResolvedValue({
        id: 'cs-t',
        capacity: 40,
      });
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);
      mockPrismaService.student_enrollments.count.mockResolvedValue(40);

      await expect(
        service.create({
          student_id: 'student-1',
          class_section_id: 'class-1',
          grade_level_id: 'grade-1',
          academic_year_id: 'year-1',
          tenant_id: 'tenant-1',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(
        mockPrismaService.student_enrollments.create,
      ).not.toHaveBeenCalled();
    });

    it('allows enrolling when the section still has a free seat', async () => {
      mockPrismaService.class_sections.findFirst.mockResolvedValue({
        id: 'cs-t',
        capacity: 40,
      });
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);
      mockPrismaService.student_enrollments.count.mockResolvedValue(39);
      mockPrismaService.student_enrollments.create.mockResolvedValue({
        id: 'enroll-ok',
        status: 'enrolled',
      });

      const result = await service.create({
        student_id: 'student-1',
        class_section_id: 'class-1',
        grade_level_id: 'grade-1',
        academic_year_id: 'year-1',
        tenant_id: 'tenant-1',
      });

      expect(result.status).toBe('enrolled');
      expect(mockPrismaService.student_enrollments.create).toHaveBeenCalled();
    });

    it('treats a null section capacity as unlimited', async () => {
      mockPrismaService.class_sections.findFirst.mockResolvedValue({
        id: 'cs-t',
        capacity: null,
      });
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);
      mockPrismaService.student_enrollments.count.mockResolvedValue(9999);
      mockPrismaService.student_enrollments.create.mockResolvedValue({
        id: 'enroll-ok',
        status: 'enrolled',
      });

      const result = await service.create({
        student_id: 'student-1',
        class_section_id: 'class-1',
        grade_level_id: 'grade-1',
        academic_year_id: 'year-1',
        tenant_id: 'tenant-1',
      });

      expect(result.status).toBe('enrolled');
      expect(
        mockPrismaService.student_enrollments.count,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.student_enrollments.create).toHaveBeenCalled();
    });

    // R9-02 regression: a cross-tenant academic_year_id must 404 too.
    it('rejects a foreign academic_year_id without creating the enrollment', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        service.create({
          student_id: 'student-1',
          class_section_id: 'class-1',
          grade_level_id: 'grade-1',
          academic_year_id: 'foreign-year',
          tenant_id: 'tenant-1',
        }),
      ).rejects.toThrow(NotFoundException);
      expect(
        mockPrismaService.student_enrollments.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('routes a status change through the guarded compare-and-set', async () => {
      const mockEnrollment = {
        id: 'enroll-1',
        tenant_id: 'tenant-1',
        status: 'enrolled',
      };
      const mockUpdated = { ...mockEnrollment, status: 'withdrawn' };
      // findFirst: (1) ownership check, (2) re-read after the guarded updateMany.
      mockPrismaService.student_enrollments.findFirst
        .mockResolvedValueOnce(mockEnrollment)
        .mockResolvedValueOnce(mockUpdated);
      mockPrismaService.student_enrollments.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.update('tenant-1', 'enroll-1', {
        status: 'withdrawn',
      });

      expect(result.status).toBe('withdrawn');
      // R86: a status change must be a status-scoped updateMany, not a bare
      // update — otherwise a terminal row could be revived to active.
      expect(
        mockPrismaService.student_enrollments.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'enroll-1',
            tenant_id: 'tenant-1',
            deleted_at: null,
            status: { in: ['active', 'enrolled'] },
          }),
          data: expect.objectContaining({ status: 'withdrawn' }),
        }),
      );
      expect(
        mockPrismaService.student_enrollments.update,
      ).not.toHaveBeenCalled();
    });

    // R86 state-machine: a terminal (withdrawn/completed/transferred) enrolment
    // cannot be revived to 'enrolled' via the generic PATCH — the guarded
    // updateMany matches 0 rows → Conflict.
    it('throws Conflict when reviving a terminal enrolment to active', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValueOnce({
        id: 'enroll-1',
        tenant_id: 'tenant-1',
        status: 'withdrawn',
      });
      mockPrismaService.student_enrollments.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        service.update('tenant-1', 'enroll-1', { status: 'enrolled' }),
      ).rejects.toThrow(ConflictException);
      expect(
        mockPrismaService.student_enrollments.update,
      ).not.toHaveBeenCalled();
    });

    it('persists withdrawal reason and date from the generic PATCH', async () => {
      mockPrismaService.student_enrollments.findFirst
        .mockResolvedValueOnce({
          id: 'enroll-1',
          tenant_id: 'tenant-1',
          status: 'enrolled',
        })
        .mockResolvedValueOnce({ id: 'enroll-1', status: 'withdrawn' });
      mockPrismaService.student_enrollments.updateMany.mockResolvedValue({
        count: 1,
      });

      await service.update('tenant-1', 'enroll-1', {
        status: 'withdrawn',
        withdrawal_date: '2026-02-03',
        withdrawal_reason: 'Relocated',
      });

      expect(
        mockPrismaService.student_enrollments.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            status: 'withdrawn',
            transfer_details: {
              withdrawal_reason: 'Relocated',
              withdrawn_at: '2026-02-03T00:00:00.000Z',
            },
          },
        }),
      );
    });

    it('stores an offset withdrawal input under the tenant calendar day', async () => {
      mockPrismaService.student_enrollments.findFirst
        .mockResolvedValueOnce({
          id: 'enroll-1',
          tenant_id: 'tenant-1',
          status: 'enrolled',
        })
        .mockResolvedValueOnce({ id: 'enroll-1', status: 'withdrawn' });
      mockPrismaService.student_enrollments.updateMany.mockResolvedValue({
        count: 1,
      });

      await service.update('tenant-1', 'enroll-1', {
        status: 'withdrawn',
        withdrawal_date: '2026-02-03T00:00:00+03:00',
      });

      expect(
        mockPrismaService.student_enrollments.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            transfer_details: expect.objectContaining({
              withdrawn_at: '2026-02-03T00:00:00.000Z',
            }),
          }),
        }),
      );
    });

    it('stamps completion_date when generic PATCH completes an enrollment', async () => {
      mockPrismaService.student_enrollments.findFirst
        .mockResolvedValueOnce({
          id: 'enroll-1',
          tenant_id: 'tenant-1',
          status: 'enrolled',
        })
        .mockResolvedValueOnce({ id: 'enroll-1', status: 'completed' });
      mockPrismaService.student_enrollments.updateMany.mockResolvedValue({
        count: 1,
      });

      await service.update('tenant-1', 'enroll-1', { status: 'completed' });

      expect(
        mockPrismaService.student_enrollments.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            status: 'completed',
            completion_date: expect.any(Date),
          },
        }),
      );
    });

    it('rejects generic transferred status because it has no target enrollment', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        id: 'enroll-1',
        tenant_id: 'tenant-1',
        status: 'enrolled',
      });

      await expect(
        service.update('tenant-1', 'enroll-1', { status: 'transferred' }),
      ).rejects.toThrow('Use the enrollment transfer endpoint');
      expect(
        mockPrismaService.student_enrollments.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('rejects withdrawal details without a withdrawn status', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        id: 'enroll-1',
        tenant_id: 'tenant-1',
        status: 'enrolled',
      });

      await expect(
        service.update('tenant-1', 'enroll-1', {
          withdrawal_reason: 'Relocated',
        }),
      ).rejects.toThrow('Withdrawal details require status withdrawn');
      expect(
        mockPrismaService.student_enrollments.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('rejects withdrawal details paired with completed status', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        id: 'enroll-1',
        tenant_id: 'tenant-1',
        status: 'enrolled',
      });

      await expect(
        service.update('tenant-1', 'enroll-1', {
          status: 'completed',
          withdrawal_reason: 'Relocated',
        }),
      ).rejects.toThrow('Withdrawal details require status withdrawn');
      expect(
        mockPrismaService.student_enrollments.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when updating enrollment from different tenant', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);

      await expect(
        service.update('tenant-2', 'enroll-1', { status: 'withdrawn' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('delete', () => {
    it('soft-deletes an enrollment after verifying ownership (BDB-4)', async () => {
      const mockEnrollment = { id: 'enroll-1', tenant_id: 'tenant-1' };
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(
        mockEnrollment,
      );
      mockPrismaService.student_enrollments.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.delete('tenant-1', 'enroll-1');

      expect(result.count).toBe(1);
      expect(
        mockPrismaService.student_enrollments.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          id: 'enroll-1',
          tenant_id: 'tenant-1',
          deleted_at: null,
          status: { in: expect.arrayContaining(['enrolled', 'pending']) },
        },
        data: { deleted_at: expect.any(Date) },
      });
      // Regression (BDB-4): rows must never be hard-deleted.
      expect(
        mockPrismaService.student_enrollments.deleteMany,
      ).not.toHaveBeenCalled();
      expect(
        mockPrismaService.student_enrollments.delete,
      ).not.toHaveBeenCalled();
    });
  });

  describe('withdraw', () => {
    it('should set status to withdrawn with reason via a guarded compare-and-set', async () => {
      const mockEnrollment = {
        id: 'enroll-1',
        tenant_id: 'tenant-1',
        status: 'enrolled',
      };
      const mockWithdrawn = { ...mockEnrollment, status: 'withdrawn' };
      // findFirst: (1) ownership check, (2) re-read after the guarded updateMany.
      mockPrismaService.student_enrollments.findFirst
        .mockResolvedValueOnce(mockEnrollment)
        .mockResolvedValueOnce(mockWithdrawn);
      mockPrismaService.student_enrollments.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.withdraw(
        'tenant-1',
        'enroll-1',
        'Family relocated',
      );

      expect(result.status).toBe('withdrawn');
      // R86: the write is a status-scoped updateMany, never a bare update.
      expect(
        mockPrismaService.student_enrollments.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'enroll-1',
            tenant_id: 'tenant-1',
            deleted_at: null,
            status: { in: ['active', 'enrolled'] },
          }),
          data: expect.objectContaining({ status: 'withdrawn' }),
        }),
      );
      expect(
        mockPrismaService.student_enrollments.update,
      ).not.toHaveBeenCalled();
    });

    // R86 state-machine: a terminal (already withdrawn/completed/transferred)
    // enrolment cannot be re-withdrawn — the guarded updateMany matches 0 rows.
    it('throws Conflict when the enrolment is no longer active (terminal state)', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValueOnce({
        id: 'enroll-1',
        tenant_id: 'tenant-1',
        status: 'withdrawn',
      });
      mockPrismaService.student_enrollments.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        service.withdraw('tenant-1', 'enroll-1', 'again'),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('getStats', () => {
    it('should return enrollment stats for a tenant', async () => {
      mockPrismaService.student_enrollments.count
        .mockResolvedValueOnce(100) // total
        .mockResolvedValueOnce(80) // active
        .mockResolvedValueOnce(10); // withdrawn

      const result = await service.getStats('tenant-1', ALL_READER);

      expect(result).toEqual({ total: 100, active: 80, withdrawn: 10 });
    });

    it('should filter stats by academic year when provided', async () => {
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);

      await service.getStats('tenant-1', ALL_READER, 'year-1');

      expect(mockPrismaService.student_enrollments.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ academic_year_id: 'year-1' }),
        }),
      );
    });
  });

  describe('bulkEnroll', () => {
    it('should create multiple enrollments at once', async () => {
      const enrollments = [
        {
          student_id: 'student-1',
          class_section_id: 'class-1',
          grade_level_id: 'grade-1',
          academic_year_id: 'year-1',
          tenant_id: 'tenant-1',
        },
        {
          student_id: 'student-2',
          class_section_id: 'class-1',
          grade_level_id: 'grade-1',
          academic_year_id: 'year-1',
          tenant_id: 'tenant-1',
        },
      ];
      mockPrismaService.student_enrollments.findMany.mockResolvedValueOnce([]);
      mockPrismaService.student_enrollments.createMany.mockResolvedValue({
        count: 2,
      });

      const result = await service.bulkEnroll(enrollments);

      expect(result.count).toBe(2);
      expect(
        mockPrismaService.student_enrollments.createMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({ status: 'enrolled' }),
          ]),
        }),
      );
    });

    // R17-03: the createMany must pass skipDuplicates:true so an admin
    // re-running the same bulk enrollment (retry / roster re-import) cannot
    // insert duplicate active enrollment rows. Without the fix the call omitted
    // skipDuplicates and duplicates slipped through (term_id is NULL on this
    // path, so the unique index never collides).
    it('R17-03: uses skipDuplicates so a re-submit is idempotent', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValueOnce([]);
      mockPrismaService.student_enrollments.createMany.mockResolvedValue({
        count: 1,
      });

      await service.bulkEnroll([
        {
          student_id: 'student-1',
          class_section_id: 'class-1',
          grade_level_id: 'grade-1',
          academic_year_id: 'year-1',
          tenant_id: 'tenant-1',
        },
      ]);

      expect(
        mockPrismaService.student_enrollments.createMany,
      ).toHaveBeenCalledWith(expect.objectContaining({ skipDuplicates: true }));
    });

    // R17-03 (idempotency): a re-submit where the student is ALREADY actively
    // enrolled for that academic year must NOT insert a second 'enrolled' row.
    // term_id is NULL on this path so the @@unique never collides and
    // skipDuplicates can't help — the verify-then-write read is what dedups.
    it('R17-03: skips students already enrolled for the same year (no duplicate insert)', async () => {
      // dedup pre-check reports student-1 already enrolled for year-1
      mockPrismaService.student_enrollments.findMany.mockResolvedValueOnce([
        { student_id: 'student-1', academic_year_id: 'year-1' },
      ]);

      const result = await service.bulkEnroll([
        {
          student_id: 'student-1',
          class_section_id: 'class-1',
          grade_level_id: 'grade-1',
          academic_year_id: 'year-1',
          tenant_id: 'tenant-1',
        },
      ]);

      expect(result).toEqual({ count: 0, skipped: 1 });
      expect(
        mockPrismaService.student_enrollments.createMany,
      ).not.toHaveBeenCalled();
    });

    // Mixed batch: one already enrolled, one new — only the new student is
    // inserted, the dedup read is tenant- and status-scoped.
    it('R17-03: inserts only the not-yet-enrolled students in a mixed batch', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValueOnce([
        { student_id: 'student-1', academic_year_id: 'year-1' },
      ]);
      mockPrismaService.student_enrollments.createMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.bulkEnroll([
        {
          student_id: 'student-1',
          class_section_id: 'class-1',
          grade_level_id: 'grade-1',
          academic_year_id: 'year-1',
          tenant_id: 'tenant-1',
        },
        {
          student_id: 'student-2',
          class_section_id: 'class-1',
          grade_level_id: 'grade-1',
          academic_year_id: 'year-1',
          tenant_id: 'tenant-1',
        },
      ]);

      expect(result).toEqual({ count: 1, skipped: 1 });
      const createArg =
        mockPrismaService.student_enrollments.createMany.mock.calls[0][0];
      expect(createArg.data).toHaveLength(1);
      expect(createArg.data[0].student_id).toBe('student-2');
      // dedup read must be tenant-scoped, not soft-deleted, only 'enrolled'
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            deleted_at: null,
            status: { in: ['active', 'enrolled'] },
          }),
        }),
      );
    });

    // R7-25: the referenced class_section_id/grade_level_id must belong to the
    // caller's tenant. Without the fix the createMany ran unconditionally and an
    // admin could plant in-tenant enrollment rows pointing at a foreign section.
    it('rejects a bulk enroll whose class section is outside the tenant', async () => {
      mockPrismaService.class_sections.findMany.mockResolvedValueOnce([]);
      await expect(
        service.bulkEnroll([
          {
            student_id: 'student-1',
            class_section_id: 'foreign-cs',
            grade_level_id: 'grade-1',
            academic_year_id: 'year-1',
            tenant_id: 'tenant-1',
          },
        ]),
      ).rejects.toThrow('Target class section not found');
      expect(
        mockPrismaService.student_enrollments.createMany,
      ).not.toHaveBeenCalled();
    });

    it('rejects a bulk enroll whose grade level is outside the tenant', async () => {
      mockPrismaService.grade_levels.findMany.mockResolvedValueOnce([]);
      await expect(
        service.bulkEnroll([
          {
            student_id: 'student-1',
            class_section_id: 'class-1',
            grade_level_id: 'foreign-gl',
            academic_year_id: 'year-1',
            tenant_id: 'tenant-1',
          },
        ]),
      ).rejects.toThrow('Target grade level not found');
      expect(
        mockPrismaService.student_enrollments.createMany,
      ).not.toHaveBeenCalled();
    });

    it('no-ops on an empty bulk enroll list (no target lookups)', async () => {
      const result = await service.bulkEnroll([]);
      expect(result).toEqual({ count: 0 });
      expect(mockPrismaService.class_sections.findMany).not.toHaveBeenCalled();
    });

    // R18-04 (HIGH): the client student_id must belong to the caller's tenant.
    // Without the fix a tenant-A admin could plant an enrollment referencing a
    // tenant-B student; GET /enrollments/:id then joins include:{students} with
    // no tenant predicate and leaks that student's name + admission_number.
    it('rejects a bulk enroll whose student is outside the tenant', async () => {
      mockPrismaService.students.findMany.mockResolvedValueOnce([]); // foreign student
      await expect(
        service.bulkEnroll([
          {
            student_id: 'foreign-student',
            class_section_id: 'class-1',
            grade_level_id: 'grade-1',
            academic_year_id: 'year-1',
            tenant_id: 'tenant-1',
          },
        ]),
      ).rejects.toThrow('Target student not found');
      expect(mockPrismaService.students.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: { in: ['foreign-student'] },
            tenant_id: 'tenant-1',
            deleted_at: null,
          }),
        }),
      );
      expect(
        mockPrismaService.student_enrollments.createMany,
      ).not.toHaveBeenCalled();
    });

    // R18-05 (LOW): the client academic_year_id must belong to the caller's
    // tenant (FK/reporting integrity).
    it('rejects a bulk enroll whose academic year is outside the tenant', async () => {
      mockPrismaService.academic_years.findMany.mockResolvedValueOnce([]);
      await expect(
        service.bulkEnroll([
          {
            student_id: 'student-1',
            class_section_id: 'class-1',
            grade_level_id: 'grade-1',
            academic_year_id: 'foreign-ay',
            tenant_id: 'tenant-1',
          },
        ]),
      ).rejects.toThrow('Target academic year not found');
      expect(
        mockPrismaService.student_enrollments.createMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('promote', () => {
    it('rejects promoting a section into itself without changing history', async () => {
      await expect(
        service.promote(
          'tenant-1',
          'same-section',
          'same-section',
          'grade-1',
          'year-1',
        ),
      ).rejects.toThrow('Source and target class sections must differ');
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
    });

    it('rejects a promotion into a class section outside the tenant', async () => {
      mockPrismaService.class_sections.findMany.mockResolvedValueOnce([]);
      await expect(
        service.promote('tenant-1', 'from-cs', 'foreign-cs', 'gl', 'ay'),
      ).rejects.toThrow('Target class section not found');
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).not.toHaveBeenCalled();
    });

    it('rejects a promotion into a grade level outside the tenant', async () => {
      mockPrismaService.grade_levels.findMany.mockResolvedValueOnce([]);
      await expect(
        service.promote('tenant-1', 'from-cs', 'cs', 'foreign-gl', 'ay'),
      ).rejects.toThrow('Target grade level not found');
    });

    it('rejects a promotion whose target section belongs to another grade', async () => {
      mockPrismaService.class_sections.findMany.mockResolvedValueOnce([
        {
          id: 'cs',
          grade_level_id: 'grade-on-section',
          academic_year_id: 'ay',
        },
      ]);

      await expect(
        service.promote('tenant-1', 'from-cs', 'cs', 'other-grade', 'ay'),
      ).rejects.toThrow(
        'Class section does not belong to the supplied grade level',
      );
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).not.toHaveBeenCalled();
    });

    // R18-05: a cross-tenant academic_year_id on promotion must 404 before the
    // roster is touched (FK/reporting integrity — the new rows would otherwise
    // be stamped with a foreign year).
    it('rejects a promotion using an academic year outside the tenant', async () => {
      mockPrismaService.academic_years.findMany.mockResolvedValueOnce([]);
      await expect(
        service.promote('tenant-1', 'from-cs', 'cs', 'gl', 'foreign-ay'),
      ).rejects.toThrow('Target academic year not found');
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).not.toHaveBeenCalled();
    });

    it('should promote all enrolled students from one class to another', async () => {
      const mockEnrollments = [
        {
          id: 'enroll-1',
          student_id: 'student-1',
          tenant_id: 'tenant-1',
          grade_level_id: 'grade-1',
        },
        {
          id: 'enroll-2',
          student_id: 'student-2',
          tenant_id: 'tenant-1',
          grade_level_id: 'grade-1',
        },
      ];

      const mockTx = {
        student_enrollments: {
          updateManyAndReturn: jest.fn().mockResolvedValue(mockEnrollments),
          createMany: jest.fn().mockResolvedValue({ count: 2 }),
          findMany: jest
            .fn()
            .mockResolvedValueOnce([]) // // pre-claim probe: no live row in another section of the target year
            .mockResolvedValue([
              { id: 'new-enroll-1', student_id: 'student-1' },
              { id: 'new-enroll-2', student_id: 'student-2' },
            ]),
          update: jest.fn().mockResolvedValue({}),
        },
      };

      mockPrismaService.student_enrollments.findMany.mockResolvedValue(
        mockEnrollments,
      );
      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn(withUnlimitedPromotionCapacity(mockTx)),
      );

      const result = await service.promote(
        'tenant-1',
        'from-class',
        'to-class',
        'grade-2',
        'year-2',
      );

      expect(result.promoted).toBe(2);
      expect(result.failed).toBe(0);
    });

    it('should return 0 promoted when no enrolled students exist', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);

      const result = await service.promote(
        'tenant-1',
        'empty-class',
        'to-class',
        'grade-2',
        'year-2',
      );

      expect(result).toEqual({ promoted: 0, failed: 0 });
    });

    it('bails (no createMany) when the source roster was claimed concurrently', async () => {
      const mockEnrollments = [
        {
          id: 'enroll-1',
          student_id: 'student-1',
          tenant_id: 'tenant-1',
          grade_level_id: 'grade-1',
        },
      ];
      const mockTx = {
        student_enrollments: {
          // The compare-and-set claim matches 0 rows — already promoted.
          updateManyAndReturn: jest.fn().mockResolvedValue([]),
          createMany: jest.fn(),
          findMany: jest.fn().mockResolvedValueOnce([]), // // pre-claim probe: no live row in another section of the target year
          update: jest.fn(),
        },
      };
      mockPrismaService.student_enrollments.findMany.mockResolvedValue(
        mockEnrollments,
      );
      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn(withUnlimitedPromotionCapacity(mockTx)),
      );

      const result = await service.promote(
        'tenant-1',
        'from-class',
        'to-class',
        'grade-2',
        'year-2',
      );

      expect(result).toEqual({ promoted: 0, failed: 1 });
      expect(
        mockTx.student_enrollments.updateManyAndReturn,
      ).toHaveBeenCalledWith({
        where: {
          id: { in: ['enroll-1'] },
          tenant_id: 'tenant-1',
          deleted_at: null,
          status: { in: ['active', 'enrolled'] },
        },
        data: {
          status: 'completed',
          completion_date: expect.any(Date),
        },
        select: { id: true, student_id: true, tenant_id: true },
      });
      expect(mockTx.student_enrollments.createMany).not.toHaveBeenCalled();
    });

    it('should promote every enrolled student without a take cap (over 100)', async () => {
      const count = 150;
      const mockEnrollments = Array.from({ length: count }, (_, i) => ({
        id: `enroll-${i}`,
        student_id: `student-${i}`,
        tenant_id: 'tenant-1',
        grade_level_id: 'grade-1',
      }));
      const mockNewEnrollments = mockEnrollments.map((e, i) => ({
        id: `new-enroll-${i}`,
        student_id: e.student_id,
      }));

      const mockTx = {
        student_enrollments: {
          updateManyAndReturn: jest.fn().mockResolvedValue(mockEnrollments),
          createMany: jest.fn().mockResolvedValue({ count }),
          findMany: jest
            .fn()
            .mockResolvedValueOnce([]) // // pre-claim probe: no live row in another section of the target year
            .mockResolvedValue(mockNewEnrollments),
          update: jest.fn().mockResolvedValue({}),
        },
      };

      mockPrismaService.student_enrollments.findMany.mockResolvedValue(
        mockEnrollments,
      );
      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn(withUnlimitedPromotionCapacity(mockTx)),
      );

      const result = await service.promote(
        'tenant-1',
        'from-class',
        'to-class',
        'grade-2',
        'year-2',
      );

      // Source query must not cap the rows it loads.
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.not.objectContaining({ take: expect.anything() }),
      );
      // New-enrollment re-query must not cap either.
      expect(mockTx.student_enrollments.findMany).toHaveBeenCalledWith(
        expect.not.objectContaining({ take: expect.anything() }),
      );
      // Every enrollment is promoted and gets its promoted_to link set.
      expect(result.promoted).toBe(count);
      expect(result.failed).toBe(0);
      expect(mockTx.student_enrollments.update).toHaveBeenCalledTimes(count);
    });

    // Partial-overlap (HIGH): a student manually enrolled into the target
    // section before the bulk rollover still holds an active target row. Writing
    // a second active (student, section, year) row trips the partial unique
    // index student_enrollments_active_unique and rolls back the WHOLE class
    // promotion, so the pre-existing student must be skipped — same guard
    // batchPromote already had via writePromotedEnrollments.
    it('skips a student who already holds an active target enrollment', async () => {
      const mockEnrollments = [
        { id: 'enroll-1', student_id: 'student-1', tenant_id: 'tenant-1' },
        { id: 'enroll-2', student_id: 'student-2', tenant_id: 'tenant-1' },
      ];
      const mockTx = {
        student_enrollments: {
          updateManyAndReturn: jest.fn().mockResolvedValue(mockEnrollments),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
          findMany: jest
            .fn()
            // 0) pre-claim probe: nothing in another section
            .mockResolvedValueOnce([])
            // 1) partial-overlap check: student-2 is already active in target
            .mockResolvedValueOnce([{ student_id: 'student-2' }])
            // 2) new-target re-query for the promoted_to back-links
            .mockResolvedValueOnce([
              { id: 'new-enroll-1', student_id: 'student-1' },
              { id: 'existing-enroll-2', student_id: 'student-2' },
            ]),
          update: jest.fn().mockResolvedValue({}),
        },
      };
      mockPrismaService.student_enrollments.findMany.mockResolvedValue(
        mockEnrollments,
      );
      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn(withUnlimitedPromotionCapacity(mockTx)),
      );

      const result = await service.promote(
        'tenant-1',
        'from-class',
        'to-class',
        'grade-2',
        'year-2',
      );

      // Only the non-overlapping student gets a new target row.
      expect(mockTx.student_enrollments.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({ student_id: 'student-1' })],
      });
      expect(result).toEqual({ promoted: 2, failed: 0 });
    });

    // A concurrent promotion can claim PART of the roster: only the rows this
    // call actually flipped enrolled→completed may be written.
    it('writes only the subset the claim actually won', async () => {
      const mockEnrollments = [
        { id: 'enroll-1', student_id: 'student-1', tenant_id: 'tenant-1' },
        { id: 'enroll-2', student_id: 'student-2', tenant_id: 'tenant-1' },
      ];
      const mockTx = {
        student_enrollments: {
          // The concurrent promotion already took enroll-2.
          updateManyAndReturn: jest.fn().mockResolvedValue([
            {
              id: 'enroll-1',
              student_id: 'student-1',
              tenant_id: 'tenant-1',
            },
          ]),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
          findMany: jest
            .fn()
            .mockResolvedValueOnce([]) // 0) pre-claim probe
            .mockResolvedValueOnce([]) // 1) no pre-existing target rows
            .mockResolvedValueOnce([
              { id: 'new-enroll-1', student_id: 'student-1' },
            ]), // 2) back-link re-query
          update: jest.fn().mockResolvedValue({}),
        },
      };
      mockPrismaService.student_enrollments.findMany.mockResolvedValue(
        mockEnrollments,
      );
      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn(withUnlimitedPromotionCapacity(mockTx)),
      );

      const result = await service.promote(
        'tenant-1',
        'from-class',
        'to-class',
        'grade-2',
        'year-2',
      );

      expect(mockTx.student_enrollments.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({ student_id: 'student-1' })],
      });
      expect(mockTx.student_enrollments.update).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ promoted: 1, failed: 1 });
    });

    it('rolls back promotion when the target section is at capacity', async () => {
      const source = {
        id: 'enroll-1',
        student_id: 'student-1',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        source,
      ]);
      const mockTx = {
        student_enrollments: {
          updateManyAndReturn: jest.fn().mockResolvedValue([source]),
          findMany: jest.fn().mockResolvedValue([]),
          count: jest.fn().mockResolvedValue(40),
          createMany: jest.fn(),
          update: jest.fn(),
        },
        class_sections: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ id: 'to-class', capacity: 40 }]),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn(withPromotionGate(mockTx)),
      );

      await expect(
        service.promote(
          'tenant-1',
          'from-class',
          'to-class',
          'grade-2',
          'year-2',
        ),
      ).rejects.toThrow(BadRequestException);
      expect(mockTx.student_enrollments.createMany).not.toHaveBeenCalled();
      expect(mockPrismaService.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        { isolationLevel: 'Serializable' },
      );
    });
  });

  describe('batchPromote', () => {
    it('should promote specific enrollment IDs', async () => {
      const mockTx = {
        student_enrollments: {
          findMany: jest
            .fn()
            // 1) source-id lookup (existing enrolled rows)
            .mockResolvedValueOnce([
              {
                id: 'enroll-1',
                student_id: 'student-1',
                tenant_id: 'tenant-1',
                status: 'enrolled',
              },
            ])
            // 1b) pre-claim probe: nothing in another section
            .mockResolvedValueOnce([])
            // 2) partial-overlap pre-existing-target check (none already active)
            .mockResolvedValueOnce([])
            // 3) new-target re-query for the promoted_to back-links
            .mockResolvedValueOnce([
              { id: 'new-enroll-1', student_id: 'student-1' },
            ]),
          // claim wins all 1 requested rows (enrolled→completed)
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
          updateManyAndReturn: jest.fn().mockResolvedValue([
            {
              id: 'enroll-1',
              student_id: 'student-1',
              tenant_id: 'tenant-1',
            },
          ]),
          update: jest.fn().mockResolvedValue({}),
        },
      };

      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn(withUnlimitedPromotionCapacity(mockTx)),
      );

      const results = await service.batchPromote(
        'tenant-1',
        ['enroll-1'],
        'to-class',
        'grade-2',
        'year-2',
        null,
        'src-year',
      );

      expect(results).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ enrollmentId: 'enroll-1', success: true }),
        ]),
      );
      // TOCTOU: the atomic enrolled→completed claim runs BEFORE createMany.
      expect(
        mockTx.student_enrollments.updateManyAndReturn,
      ).toHaveBeenCalledWith({
        where: {
          id: { in: ['enroll-1'] },
          tenant_id: 'tenant-1',
          deleted_at: null,
          status: { in: ['active', 'enrolled'] },
        },
        data: {
          status: 'completed',
          completion_date: expect.any(Date),
        },
        select: { id: true, student_id: true, tenant_id: true },
      });
    });

    it('writes only rows returned by a partial atomic claim', async () => {
      const existing = [
        {
          id: 'enroll-1',
          student_id: 'student-1',
          tenant_id: 'tenant-1',
          status: 'enrolled',
        },
        {
          id: 'enroll-2',
          student_id: 'student-2',
          tenant_id: 'tenant-1',
          status: 'enrolled',
        },
      ];
      const mockTx = {
        student_enrollments: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce(existing)
            .mockResolvedValueOnce([]) // pre-claim probe
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([{ id: 'new-2', student_id: 'student-2' }]),
          // Another workflow completed enroll-1 after the pre-read. Only
          // enroll-2 belongs to this promotion's update ... RETURNING result.
          updateManyAndReturn: jest.fn().mockResolvedValue([
            {
              id: 'enroll-2',
              student_id: 'student-2',
              tenant_id: 'tenant-1',
            },
          ]),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
          update: jest.fn().mockResolvedValue({}),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn(withUnlimitedPromotionCapacity(mockTx)),
      );

      const results = await service.batchPromote(
        'tenant-1',
        ['enroll-1', 'enroll-2'],
        'to-class',
        'grade-2',
        'year-2',
        null,
        'src-year',
      );

      expect(mockTx.student_enrollments.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({ student_id: 'student-2' })],
      });
      expect(results).toEqual(
        expect.arrayContaining([
          {
            enrollmentId: 'enroll-1',
            success: false,
            error: 'No longer enrolled',
          },
          expect.objectContaining({
            enrollmentId: 'enroll-2',
            success: true,
          }),
        ]),
      );
    });

    it('creates one target row when requested source ids share a student', async () => {
      const existing = [
        {
          id: 'enroll-a',
          student_id: 'student-1',
          tenant_id: 'tenant-1',
          status: 'enrolled',
        },
        {
          id: 'enroll-b',
          student_id: 'student-1',
          tenant_id: 'tenant-1',
          status: 'active',
        },
      ];
      const mockTx = {
        student_enrollments: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce(existing)
            .mockResolvedValueOnce([]) // pre-claim probe
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([
              { id: 'new-enroll', student_id: 'student-1' },
            ]),
          updateManyAndReturn: jest.fn().mockResolvedValue(existing),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
          update: jest.fn().mockResolvedValue({}),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn(withUnlimitedPromotionCapacity(mockTx)),
      );

      const results = await service.batchPromote(
        'tenant-1',
        ['enroll-a', 'enroll-b'],
        'to-class',
        'grade-2',
        'year-2',
        null,
        'src-year',
      );

      const inserts =
        mockTx.student_enrollments.createMany.mock.calls[0][0].data;
      expect(inserts).toHaveLength(1);
      expect(inserts[0].student_id).toBe('student-1');
      expect(results).toHaveLength(2);
      expect(results.every((result: any) => result.success)).toBe(true);
    });

    it('does not complete an enrollment already in the target section', async () => {
      const updateManyAndReturn = jest.fn();
      const createMany = jest.fn();
      const mockTx = {
        student_enrollments: {
          findMany: jest.fn().mockResolvedValueOnce([
            {
              id: 'enroll-target',
              student_id: 'student-1',
              tenant_id: 'tenant-1',
              class_section_id: 'to-class',
              status: 'enrolled',
            },
          ]),
          updateManyAndReturn,
          createMany,
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((fn) => fn(mockTx));

      const results = await service.batchPromote(
        'tenant-1',
        ['enroll-target'],
        'to-class',
        'grade-2',
        'year-2',
        null,
        'src-year',
      );

      expect(results).toEqual([
        {
          enrollmentId: 'enroll-target',
          success: false,
          error: 'Already enrolled in target section',
        },
      ]);
      expect(updateManyAndReturn).not.toHaveBeenCalled();
      expect(createMany).not.toHaveBeenCalled();
    });

    it('should return empty array when no enrollment IDs provided', async () => {
      const results = await service.batchPromote(
        'tenant-1',
        [],
        'to-class',
        'grade-2',
        'year-2',
        null,
        'src-year',
      );

      expect(results).toEqual([]);
    });

    it('should mark not-found enrollments as failed', async () => {
      const mockTx = {
        student_enrollments: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce([]) // No enrollments found
            .mockResolvedValueOnce([]),
          createMany: jest.fn().mockResolvedValue({ count: 0 }),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          update: jest.fn().mockResolvedValue({}),
        },
      };

      (mockPrismaService as any).$transaction = jest.fn((fn) => fn(mockTx));

      const results = await service.batchPromote(
        'tenant-1',
        ['nonexistent-1', 'nonexistent-2'],
        'to-class',
        'grade-2',
        'year-2',
        null,
        'src-year',
      );

      expect(results).toHaveLength(2);
      results.forEach((r: any) => {
        expect(r.success).toBe(false);
        expect(r.error).toBe('Not found');
      });
    });

    // Domain invariant: a withdrawn/completed/graduated enrollment must NOT be
    // promoted — doing so would re-activate it AND create a duplicate active
    // row. It is reported ineligible and no new enrollment is written.
    it('reports a withdrawn enrollment ineligible and writes no new row', async () => {
      const createMany = jest.fn().mockResolvedValue({ count: 0 });
      const mockTx = {
        student_enrollments: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce([
              {
                id: 'enroll-w',
                student_id: 'student-1',
                tenant_id: 'tenant-1',
                status: 'withdrawn',
              },
            ])
            .mockResolvedValueOnce([]),
          createMany,
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          update: jest.fn().mockResolvedValue({}),
        },
      };

      (mockPrismaService as any).$transaction = jest.fn((fn) => fn(mockTx));

      const results = await service.batchPromote(
        'tenant-1',
        ['enroll-w'],
        'to-class',
        'grade-2',
        'year-2',
        null,
        'src-year',
      );

      expect(results).toEqual([
        {
          enrollmentId: 'enroll-w',
          success: false,
          error: 'Not in enrolled state',
        },
      ]);
      // The eligible subset is empty → no create/update of any kind.
      expect(createMany).not.toHaveBeenCalled();
      expect(mockTx.student_enrollments.update).not.toHaveBeenCalled();
    });

    // STATUS-VOCAB (LOW): a legacy 'active' row is the SAME currently-enrolled
    // state as 'enrolled' (ENROLLED_STATUSES). The partition must treat it
    // consistently — eligible-and-promoted, NEVER also seeded into the
    // "Not in enrolled state" failure envelope. Regression guard for the
    // single-literal `status !== 'enrolled'` seed that would double-classify it.
    it('promotes a legacy active enrollment and never reports it ineligible', async () => {
      const createMany = jest.fn().mockResolvedValue({ count: 1 });
      const mockTx = {
        student_enrollments: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce([
              {
                id: 'enroll-a',
                student_id: 'student-1',
                tenant_id: 'tenant-1',
                status: 'active',
              },
            ])
            .mockResolvedValueOnce([]) // pre-claim probe
            .mockResolvedValueOnce([]) // partial-overlap pre-existing check
            .mockResolvedValueOnce([
              { id: 'new-enroll-a', student_id: 'student-1' },
            ]),
          createMany,
          updateManyAndReturn: jest.fn().mockResolvedValue([
            {
              id: 'enroll-a',
              student_id: 'student-1',
              tenant_id: 'tenant-1',
            },
          ]),
          update: jest.fn().mockResolvedValue({}),
        },
      };

      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn(withUnlimitedPromotionCapacity(mockTx)),
      );

      const results = await service.batchPromote(
        'tenant-1',
        ['enroll-a'],
        'to-class',
        'grade-2',
        'year-2',
        null,
        'src-year',
      );

      // Consistent partition: exactly one result, the promoted success — the
      // legacy 'active' row is NOT also seeded as ineligible.
      expect(results).toHaveLength(1);
      expect(results).toContainEqual(
        expect.objectContaining({ enrollmentId: 'enroll-a', success: true }),
      );
      expect(results).not.toContainEqual(
        expect.objectContaining({ error: 'Not in enrolled state' }),
      );
      expect(createMany).toHaveBeenCalled();
    });

    it('should promote every requested id without a take cap (over 100)', async () => {
      const count = 150;
      const ids = Array.from({ length: count }, (_, i) => `enroll-${i}`);
      const existing = ids.map((id, i) => ({
        id,
        student_id: `student-${i}`,
        tenant_id: 'tenant-1',
        status: 'enrolled',
      }));
      const created = existing.map((e, i) => ({
        id: `new-enroll-${i}`,
        student_id: e.student_id,
      }));

      const mockTx = {
        student_enrollments: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce(existing) // source-id lookup
            .mockResolvedValueOnce([]) // pre-claim probe
            .mockResolvedValueOnce([]) // partial-overlap pre-existing check
            .mockResolvedValueOnce(created), // new-target re-query
          // claim wins all `count` rows.
          createMany: jest.fn().mockResolvedValue({ count }),
          updateManyAndReturn: jest.fn().mockResolvedValue(existing),
          update: jest.fn().mockResolvedValue({}),
        },
      };

      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn(withUnlimitedPromotionCapacity(mockTx)),
      );

      const results = await service.batchPromote(
        'tenant-1',
        ids,
        'to-class',
        'grade-2',
        'year-2',
        null,
        'src-year',
      );

      // Neither the existing-id lookup nor the re-query may cap rows.
      mockTx.student_enrollments.findMany.mock.calls.forEach(([arg]) => {
        expect(arg).toEqual(
          expect.not.objectContaining({ take: expect.anything() }),
        );
      });
      // Every requested id is promoted and linked.
      expect(results).toHaveLength(count);
      expect(results.every((r: any) => r.success)).toBe(true);
      expect(mockTx.student_enrollments.update).toHaveBeenCalledTimes(count);
    });

    // TOCTOU (HIGH): a SECOND batchPromote with the SAME enrollmentIds — a retry,
    // double-click, or offline replay — must create ZERO new target rows. The
    // first call already flipped the source rows enrolled→completed, so the
    // atomic compare-and-set claim wins 0 rows on the replay and we bail BEFORE
    // createMany instead of inserting duplicate active enrollments. Mirrors the
    // promote() "bails (no createMany) when the source roster was claimed
    // concurrently" guarantee.
    it('replayed batchPromote with the same ids creates 0 new rows', async () => {
      const createMany = jest.fn();
      const mockTx = {
        student_enrollments: {
          // The source rows still resolve (deleted_at:null, in the id list) but
          // they are already 'completed' from the first call.
          findMany: jest
            .fn()
            .mockResolvedValueOnce([
              {
                id: 'enroll-1',
                student_id: 'student-1',
                tenant_id: 'tenant-1',
                status: 'enrolled',
              },
            ])
            .mockResolvedValueOnce([]), // pre-claim probe
          // Atomic claim WHERE status:'enrolled' matches 0 rows on the replay.
          updateManyAndReturn: jest.fn().mockResolvedValue([]),
          createMany,
          update: jest.fn(),
        },
      };

      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn(withUnlimitedPromotionCapacity(mockTx)),
      );

      const results = await service.batchPromote(
        'tenant-1',
        ['enroll-1'],
        'to-class',
        'grade-2',
        'year-2',
        null,
        'src-year',
      );

      // No second target enrollment is created and no back-link runs.
      expect(createMany).not.toHaveBeenCalled();
      expect(mockTx.student_enrollments.update).not.toHaveBeenCalled();
      // The claim ran with the enrolled-only compare-and-set predicate.
      expect(
        mockTx.student_enrollments.updateManyAndReturn,
      ).toHaveBeenCalledWith({
        where: {
          id: { in: ['enroll-1'] },
          tenant_id: 'tenant-1',
          deleted_at: null,
          status: { in: ['active', 'enrolled'] },
        },
        data: {
          status: 'completed',
          completion_date: expect.any(Date),
        },
        select: { id: true, student_id: true, tenant_id: true },
      });
      // The replayed id is reported as already-promoted, not a fresh success.
      expect(results).toEqual([
        {
          enrollmentId: 'enroll-1',
          success: false,
          error: 'Already promoted',
        },
      ]);
    });

    // Partial-overlap (HIGH): when a concurrent batchPromote already promoted
    // SOME of the requested students (so they hold an active target enrollment),
    // the survivor must NOT insert a duplicate active row for those students —
    // it skips them in createMany while still promoting the rest.
    it('skips students already holding an active target enrollment', async () => {
      const createMany = jest.fn().mockResolvedValue({ count: 1 });
      const mockTx = {
        student_enrollments: {
          findMany: jest
            .fn()
            // 1) source-id lookup: both students still enrolled at source
            .mockResolvedValueOnce([
              {
                id: 'enroll-1',
                student_id: 'student-1',
                tenant_id: 'tenant-1',
                status: 'enrolled',
              },
              {
                id: 'enroll-2',
                student_id: 'student-2',
                tenant_id: 'tenant-1',
                status: 'enrolled',
              },
            ])
            // 1b) pre-claim probe: nothing in another section
            .mockResolvedValueOnce([])
            // 2) partial-overlap: student-1 ALREADY has an active target row
            .mockResolvedValueOnce([{ student_id: 'student-1' }])
            // 3) new-target re-query after the dedup'd createMany
            .mockResolvedValueOnce([
              { id: 'new-1', student_id: 'student-1' },
              { id: 'new-2', student_id: 'student-2' },
            ]),
          updateManyAndReturn: jest.fn().mockResolvedValue([
            {
              id: 'enroll-1',
              student_id: 'student-1',
              tenant_id: 'tenant-1',
            },
            {
              id: 'enroll-2',
              student_id: 'student-2',
              tenant_id: 'tenant-1',
            },
          ]),
          createMany,
          update: jest.fn().mockResolvedValue({}),
        },
      };

      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn(withUnlimitedPromotionCapacity(mockTx)),
      );

      await service.batchPromote(
        'tenant-1',
        ['enroll-1', 'enroll-2'],
        'to-class',
        'grade-2',
        'year-2',
        null,
        'src-year',
      );

      // Only the non-overlapping student-2 is inserted; student-1 is skipped.
      expect(createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            student_id: 'student-2',
            class_section_id: 'to-class',
          }),
        ],
      });
    });

    // R18-05 (LOW): a cross-tenant academic_year_id on batch promotion must 404
    // before any rows are created.
    it('rejects a batch promotion using an academic year outside the tenant', async () => {
      mockPrismaService.academic_years.findMany.mockResolvedValueOnce([]);
      const createMany = jest.fn();
      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn({ student_enrollments: { createMany, findMany: jest.fn() } }),
      );
      await expect(
        service.batchPromote(
          'tenant-1',
          ['enroll-1'],
          'to-class',
          'grade-2',
          'foreign-ay',
          null,
          'src-year',
        ),
      ).rejects.toThrow('Target academic year not found');
      expect(createMany).not.toHaveBeenCalled();
    });
  });

  describe('bulkEnrollStudents', () => {
    it('should batch enroll students and return enrolled/failed lists', async () => {
      const mockTx = {
        // New contract: capacity is recounted inside the tx (no capacity
        // field = unlimited → insert proceeds).
        class_sections: {
          findMany: jest.fn().mockResolvedValue([{ id: 'class-1' }]),
        },
        student_enrollments: {
          createMany: jest.fn().mockResolvedValue({ count: 2 }),
          // 1st findMany = idempotency dedup pre-check (none already enrolled);
          // 2nd findMany = post-insert verification.
          findMany: jest
            .fn()
            .mockResolvedValueOnce([])
            .mockResolvedValue([
              { id: 'enroll-1', student_id: 'student-1' },
              { id: 'enroll-2', student_id: 'student-2' },
            ]),
        },
      };

      (mockPrismaService as any).$transaction = jest.fn((fn) => fn(mockTx));

      const result = await service.bulkEnrollStudents(
        ['student-1', 'student-2'],
        'class-1',
        'grade-1',
        'year-1',
        'tenant-1',
      );

      expect(result.enrolled).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
    });

    it('should report students that failed to enroll', async () => {
      const mockTx = {
        class_sections: {
          findMany: jest.fn().mockResolvedValue([{ id: 'class-1' }]),
        },
        student_enrollments: {
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
          findMany: jest
            .fn()
            .mockResolvedValueOnce([]) // dedup pre-check: none already enrolled
            .mockResolvedValue([
              { id: 'enroll-1', student_id: 'student-1' },
              // student-2 not created (e.g., duplicate)
            ]),
        },
      };

      (mockPrismaService as any).$transaction = jest.fn((fn) => fn(mockTx));

      const result = await service.bulkEnrollStudents(
        ['student-1', 'student-2'],
        'class-1',
        'grade-1',
        'year-1',
        'tenant-1',
      );

      expect(result.enrolled).toHaveLength(1);
      expect(result.failed).toEqual(['student-2']);
    });

    it('should use skipDuplicates option', async () => {
      const mockTx = {
        class_sections: {
          findMany: jest.fn().mockResolvedValue([{ id: 'class-1' }]),
        },
        student_enrollments: {
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
          findMany: jest
            .fn()
            .mockResolvedValueOnce([]) // dedup pre-check
            .mockResolvedValue([{ id: 'enroll-1', student_id: 'student-1' }]),
        },
      };

      (mockPrismaService as any).$transaction = jest.fn((fn) => fn(mockTx));

      await service.bulkEnrollStudents(
        ['student-1'],
        'class-1',
        'grade-1',
        'year-1',
        'tenant-1',
      );

      expect(mockTx.student_enrollments.createMany).toHaveBeenCalledWith(
        expect.objectContaining({ skipDuplicates: true }),
      );
    });

    // R17-03 (idempotency): a re-run where every student is already enrolled
    // for that year must NOT insert any new rows (term_id is NULL so the
    // @@unique can't collide; the dedup read is what prevents the duplicate).
    it('R17-03: does not re-insert students already enrolled this year', async () => {
      const createMany = jest.fn();
      const mockTx = {
        student_enrollments: {
          createMany,
          // 1st findMany = dedup pre-check: both students already enrolled.
          findMany: jest
            .fn()
            .mockResolvedValueOnce([
              { student_id: 'student-1' },
              { student_id: 'student-2' },
            ])
            // 2nd findMany = verification: existing rows are returned as enrolled.
            .mockResolvedValue([
              { id: 'enroll-1', student_id: 'student-1' },
              { id: 'enroll-2', student_id: 'student-2' },
            ]),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((fn) => fn(mockTx));

      const result = await service.bulkEnrollStudents(
        ['student-1', 'student-2'],
        'class-1',
        'grade-1',
        'year-1',
        'tenant-1',
      );

      expect(createMany).not.toHaveBeenCalled();
      // dedup read is tenant- + year- + status-scoped, not soft-deleted
      expect(mockTx.student_enrollments.findMany).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            academic_year_id: 'year-1',
            // dedup on the currently-enrolled set (incl. legacy 'active')
            status: { in: ['active', 'enrolled'] },
            deleted_at: null,
          }),
        }),
      );
      expect(result.enrolled).toHaveLength(2);
    });

    it('should not misreport students past the 100th as failed', async () => {
      const studentIds = Array.from(
        { length: 150 },
        (_, i) => `student-${i + 1}`,
      );
      const createdRows = studentIds.map((id, i) => ({
        id: `enroll-${i + 1}`,
        student_id: id,
      }));
      const findMany = jest
        .fn()
        .mockResolvedValueOnce([]) // dedup pre-check: none already enrolled
        .mockResolvedValue(createdRows);
      const mockTx = {
        class_sections: {
          findMany: jest.fn().mockResolvedValue([{ id: 'class-1' }]),
        },
        student_enrollments: {
          createMany: jest.fn().mockResolvedValue({ count: 150 }),
          findMany,
        },
      };

      (mockPrismaService as any).$transaction = jest.fn((fn) => fn(mockTx));

      const result = await service.bulkEnrollStudents(
        studentIds,
        'class-1',
        'grade-1',
        'year-1',
        'tenant-1',
      );

      // Verification re-query must not cap at 100, otherwise students
      // 101-150 would be wrongly reported as failed.
      expect(findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({ take: studentIds.length }),
      );
      expect(result.enrolled).toHaveLength(150);
      expect(result.failed).toHaveLength(0);
    });

    // R7-25: destination section/grade must be in the caller's tenant before
    // any enrollment rows are created.
    it('rejects when the destination class section is outside the tenant', async () => {
      mockPrismaService.class_sections.findMany.mockResolvedValueOnce([]);
      const createMany = jest.fn();
      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn({ student_enrollments: { createMany, findMany: jest.fn() } }),
      );
      await expect(
        service.bulkEnrollStudents(
          ['student-1'],
          'foreign-cs',
          'grade-1',
          'year-1',
          'tenant-1',
        ),
      ).rejects.toThrow('Target class section not found');
      expect(createMany).not.toHaveBeenCalled();
    });

    it('rejects when the destination grade level is outside the tenant', async () => {
      mockPrismaService.grade_levels.findMany.mockResolvedValueOnce([]);
      const createMany = jest.fn();
      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn({ student_enrollments: { createMany, findMany: jest.fn() } }),
      );
      await expect(
        service.bulkEnrollStudents(
          ['student-1'],
          'class-1',
          'foreign-gl',
          'year-1',
          'tenant-1',
        ),
      ).rejects.toThrow('Target grade level not found');
      expect(createMany).not.toHaveBeenCalled();
    });

    // R18-04 (HIGH): a foreign student_id in the studentIds array must 404
    // before any rows are created (else cross-tenant student PII leaks via
    // GET /enrollments/:id).
    it('rejects when a student is outside the tenant', async () => {
      mockPrismaService.students.findMany.mockResolvedValueOnce([
        { id: 'student-1' },
      ]); // only one of two resolves in-tenant
      const createMany = jest.fn();
      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn({ student_enrollments: { createMany, findMany: jest.fn() } }),
      );
      await expect(
        service.bulkEnrollStudents(
          ['student-1', 'foreign-student'],
          'class-1',
          'grade-1',
          'year-1',
          'tenant-1',
        ),
      ).rejects.toThrow('Target student not found');
      expect(createMany).not.toHaveBeenCalled();
    });

    // R18-05 (LOW): a foreign academic_year_id must 404 before any rows are
    // created (FK/reporting integrity).
    it('rejects when the academic year is outside the tenant', async () => {
      mockPrismaService.academic_years.findMany.mockResolvedValueOnce([]);
      const createMany = jest.fn();
      (mockPrismaService as any).$transaction = jest.fn((fn) =>
        fn({ student_enrollments: { createMany, findMany: jest.fn() } }),
      );
      await expect(
        service.bulkEnrollStudents(
          ['student-1'],
          'class-1',
          'grade-1',
          'foreign-ay',
          'tenant-1',
        ),
      ).rejects.toThrow('Target academic year not found');
      expect(createMany).not.toHaveBeenCalled();
    });
  });

  describe('create - additional edge cases', () => {
    it('should use provided enrollment_date when specified', async () => {
      const createData = {
        student_id: 'student-1',
        class_section_id: 'class-1',
        grade_level_id: 'grade-1',
        academic_year_id: 'year-1',
        tenant_id: 'tenant-1',
        enrollment_date: '2026-01-15',
      };
      // R70-01: no existing active enrolment → the idempotency guard passes
      // through to create().
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);
      mockPrismaService.student_enrollments.create.mockResolvedValue({
        id: 'e-1',
        ...createData,
      });

      await service.create(createData);

      expect(mockPrismaService.student_enrollments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            enrollment_date: new Date('2026-01-15'),
          }),
        }),
      );
    });

    it('should default enrollment_date to now when not provided', async () => {
      const createData = {
        student_id: 'student-1',
        class_section_id: 'class-1',
        grade_level_id: 'grade-1',
        academic_year_id: 'year-1',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);
      mockPrismaService.student_enrollments.create.mockResolvedValue({
        id: 'e-2',
        ...createData,
      });

      await service.create(createData);

      expect(mockPrismaService.student_enrollments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            enrollment_date: expect.any(Date),
          }),
        }),
      );
    });

    it('R70-01: returns the existing active enrolment idempotently (no duplicate create)', async () => {
      // A retry / double-click / offline replay must NOT insert a second active
      // row — the @@unique never fires with NULL term_id.
      // Same-section retry: the fixture must carry the section it stands for,
      // because the create guard is keyed on (student_id, academic_year_id)
      // and only returns idempotently when the live row IS this section.
      const existing = {
        id: 'existing-enrol',
        status: 'enrolled',
        class_section_id: 'class-1',
      };
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(
        existing,
      );

      const result = await service.create({
        student_id: 'student-1',
        class_section_id: 'class-1',
        grade_level_id: 'grade-1',
        academic_year_id: 'year-1',
        tenant_id: 'tenant-1',
      });

      expect(result).toEqual(existing);
      expect(
        mockPrismaService.student_enrollments.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('findAll - pagination', () => {
    it('should use default page=1, limit=25 when not specified', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);

      const result = await service.findAll('tenant-1', ALL_READER);

      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(25);
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(expect.objectContaining({ skip: 0, take: 25 }));
    });

    it('should apply custom pagination', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      mockPrismaService.student_enrollments.count.mockResolvedValue(50);

      const result = await service.findAll('tenant-1', ALL_READER, {
        page: 3,
        limit: 10,
      });

      expect(result.meta.page).toBe(3);
      expect(result.meta.limit).toBe(10);
      expect(result.meta.hasMore).toBe(true);
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(expect.objectContaining({ skip: 20, take: 10 }));
    });

    it('should set hasMore=false when on last page', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      mockPrismaService.student_enrollments.count.mockResolvedValue(5);

      const result = await service.findAll('tenant-1', ALL_READER, {
        page: 1,
        limit: 25,
      });

      expect(result.meta.hasMore).toBe(false);
    });
  });

  describe('findOne - not found', () => {
    it('should throw NotFoundException with descriptive message', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);

      await expect(
        service.findOne('tenant-1', READ_SCOPE, 'bad-id'),
      ).rejects.toThrow('Enrollment not found');
    });
  });

  describe('delete - ownership verification', () => {
    it('should throw NotFoundException when deleting enrollment from wrong tenant', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);

      await expect(service.delete('wrong-tenant', 'enroll-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findByStudent', () => {
    it('should return enrollments for a specific student', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        { id: 'e-1' },
      ]);

      const result = await service.findByStudent(
        'tenant-1',
        READ_SCOPE,
        'student-1',
      );

      expect(result).toHaveLength(1);
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            student_id: 'student-1',
            tenant_id: 'tenant-1',
            deleted_at: null,
            students: READ_RELATION,
          },
        }),
      );
    });
  });

  describe('findByClass', () => {
    it('should return enrollments for a class section', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);

      await service.findByClass('tenant-1', READ_SCOPE, 'cs-1');

      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            class_section_id: 'cs-1',
            // Default roster matches BOTH canonical + legacy enrolled values so
            // no currently-enrolled student is silently dropped.
            status: { in: ['active', 'enrolled'] },
            tenant_id: 'tenant-1',
            deleted_at: null,
            students: READ_RELATION,
          },
        }),
      );
    });
  });

  describe('getClassStats', () => {
    it('should return class enrollment statistics', async () => {
      mockPrismaService.student_enrollments.count
        .mockResolvedValueOnce(30) // total
        .mockResolvedValueOnce(25) // active
        .mockResolvedValueOnce(3) // pending
        .mockResolvedValueOnce(2); // withdrawn
      mockPrismaService.class_sections.findFirst.mockResolvedValue({
        capacity: 40,
      });

      const result = await service.getClassStats(
        'tenant-1',
        READ_SCOPE,
        'cs-1',
      );

      expect(result).toEqual({
        total: 30,
        active: 25,
        pending: 3,
        withdrawn: 2,
        capacity: 40,
      });
    });
  });

  describe('getActiveCount', () => {
    it('should return count of enrolled students', async () => {
      mockPrismaService.student_enrollments.count.mockResolvedValue(20);

      const result = await service.getActiveCount(
        'tenant-1',
        READ_SCOPE,
        'cs-1',
      );

      expect(result).toBe(20);
    });
  });

  describe('complete', () => {
    it('should set status to completed with completion_date via a guarded compare-and-set', async () => {
      mockPrismaService.student_enrollments.findFirst
        .mockResolvedValueOnce({ id: 'e-1', tenant_id: 'tenant-1' }) // ownership
        .mockResolvedValueOnce({ id: 'e-1', status: 'completed' }); // re-read
      mockPrismaService.student_enrollments.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.complete('tenant-1', 'e-1');

      expect(result.status).toBe('completed');
      expect(
        mockPrismaService.student_enrollments.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'e-1',
            tenant_id: 'tenant-1',
            deleted_at: null,
            status: { in: ['active', 'enrolled'] },
          }),
          data: expect.objectContaining({
            status: 'completed',
            completion_date: expect.any(Date),
          }),
        }),
      );
      expect(
        mockPrismaService.student_enrollments.update,
      ).not.toHaveBeenCalled();
    });

    // R86 state-machine: a terminal enrolment cannot be re-completed.
    it('throws Conflict when the enrolment is no longer active', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValueOnce({
        id: 'e-1',
        tenant_id: 'tenant-1',
        status: 'withdrawn',
      });
      mockPrismaService.student_enrollments.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(service.complete('tenant-1', 'e-1')).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('checkExisting', () => {
    it('should return enrollment when it exists', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        id: 'e-1',
      });

      const result = await service.checkExisting(
        'tenant-1',
        { tenantWide: true, organizationIds: [] },
        's-1',
        'cs-1',
        'ay-1',
      );

      expect(result).toEqual({ id: 'e-1' });
    });

    it('should return null when no matching enrollment', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);

      const result = await service.checkExisting(
        'tenant-1',
        { tenantWide: true, organizationIds: [] },
        's-1',
        'cs-1',
        'ay-1',
      );

      expect(result).toBeNull();
    });
  });

  describe('batchWithdraw', () => {
    beforeEach(() => {
      // Earlier suites reassign $transaction to a local mockTx (which lacks
      // student_enrollments.updateMany); clearAllMocks does not undo a direct
      // property reassignment. Restore it to pass the full mockPrismaService.
      (mockPrismaService as any).$transaction = jest.fn((fn: any) =>
        fn(mockPrismaService),
      );
    });

    it('verifies ownership with one tenant-scoped findMany then updateMany inside a transaction; reports unmatched ids as failed', async () => {
      // Only e-1 is owned by tenant-1; e-2 belongs to another tenant / is gone.
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        { id: 'e-1' },
      ]);
      mockPrismaService.student_enrollments.updateManyAndReturn.mockResolvedValue(
        [{ id: 'e-1' }],
      );

      const results = await service.batchWithdraw(
        'tenant-1',
        ['e-1', 'e-2'],
        'Moved away',
      );

      // Single tenant-scoped ownership read — no per-id findFirst loop.
      // The read carries an explicit `take` bounded by the id `in` set (the DTO
      // caps enrollmentIds at 100) to satisfy the unbounded-query gate.
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith({
        where: {
          deleted_at: null,
          id: { in: ['e-1', 'e-2'] },
          tenant_id: 'tenant-1',
        },
        select: { id: true },
        take: 2,
      });
      // One bulk update for the matched ids only, still tenant-scoped.
      expect(
        mockPrismaService.student_enrollments.updateManyAndReturn,
      ).toHaveBeenCalledTimes(1);
      expect(
        mockPrismaService.student_enrollments.updateManyAndReturn,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: { in: ['e-1'] },
            tenant_id: 'tenant-1',
            deleted_at: null,
            status: { in: ['active', 'enrolled'] },
          },
          data: expect.objectContaining({ status: 'withdrawn' }),
        }),
      );

      expect(results).toEqual([
        { enrollmentId: 'e-1', success: true },
        {
          enrollmentId: 'e-2',
          success: false,
          error: 'Enrollment not found',
        },
      ]);
    });

    it('skips updateMany entirely when no ids are owned by the tenant', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);

      const results = await service.batchWithdraw(
        'tenant-1',
        ['e-x', 'e-y'],
        'gone',
      );

      expect(
        mockPrismaService.student_enrollments.updateManyAndReturn,
      ).not.toHaveBeenCalled();
      expect(results.every((r) => r.success === false)).toBe(true);
    });

    it('does not overwrite a completed or transferred enrollment', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        { id: 'e-active' },
        { id: 'e-transferred' },
      ]);
      // Atomic status predicate wins only the still-active row. The transferred
      // row keeps its status and transferred_to history untouched.
      mockPrismaService.student_enrollments.updateManyAndReturn.mockResolvedValue(
        [{ id: 'e-active' }],
      );

      const results = await service.batchWithdraw(
        'tenant-1',
        ['e-active', 'e-transferred'],
        'Moved away',
      );

      expect(results).toEqual([
        { enrollmentId: 'e-active', success: true },
        {
          enrollmentId: 'e-transferred',
          success: false,
          error: 'Enrollment is not active',
        },
      ]);
      expect(
        mockPrismaService.student_enrollments.updateManyAndReturn,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['active', 'enrolled'] },
          }),
        }),
      );
    });
  });

  // =========================================================================
  // Additional coverage: transfer, findByStudentDetailed, findByClassDetailed
  // =========================================================================

  describe('transfer', () => {
    it('should demote the old class (guarded) and enroll in the new class', async () => {
      // findFirst calls: (1) ownership, (2) R86 idempotency checkExisting -> null
      // so the transfer proceeds into the transaction.
      mockPrismaService.student_enrollments.findFirst
        .mockResolvedValueOnce({
          id: 'e-1',
          tenant_id: 'tenant-1',
          student_id: 'stu-1',
          academic_year_id: 'ay-1',
        })
        .mockResolvedValueOnce(null);
      const txMock = {
        student_enrollments: {
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          // applyActiveTransition re-reads the demoted row after the guarded
          // updateMany (R86 state-machine) before the new-class create.
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'e-1', status: 'transferred' }),
          // Capacity recount for the target section (assertSectionHasCapacity).
          count: jest.fn().mockResolvedValue(0),
          create: jest
            .fn()
            .mockResolvedValue({ id: 'e-new', status: 'enrolled' }),
        },
        // Target-section capacity lookup inside the tx.
        class_sections: {
          findFirst: jest.fn().mockResolvedValue({ capacity: 40 }),
        },
      };
      mockPrismaService.$transaction.mockImplementation(async (fn: any) =>
        fn(txMock),
      );

      const result = await service.transfer(
        'tenant-1',
        'e-1',
        'new-class-1',
        'Transfer reason',
      );
      // R86 state-machine: source demotion is a status-scoped updateMany.
      expect(txMock.student_enrollments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'e-1',
            status: { in: ['active', 'enrolled'] },
          }),
          data: expect.objectContaining({ status: 'transferred' }),
        }),
      );
      expect(txMock.student_enrollments.create).toHaveBeenCalled();
      expect(result).toEqual({ id: 'e-new', status: 'enrolled' });
    });

    // R86 idempotency: a replayed transfer (source already transferred to the
    // active target section) returns the existing row without another write.
    it('returns the existing target enrolment idempotently (no second insert)', async () => {
      mockPrismaService.student_enrollments.findFirst
        .mockResolvedValueOnce({
          id: 'e-1',
          tenant_id: 'tenant-1',
          student_id: 'stu-1',
          academic_year_id: 'ay-1',
          status: 'transferred',
          transfer_details: { transferred_to: 'new-class-1' },
        })
        .mockResolvedValueOnce({ id: 'e-target', status: 'enrolled' });
      const txMock = {
        student_enrollments: {
          findFirst: jest
            .fn()
            .mockResolvedValueOnce({ id: 'e-target', status: 'enrolled' })
            .mockResolvedValueOnce({
              id: 'e-1',
              status: 'transferred',
              transfer_details: { transferred_to: 'new-class-1' },
            }),
          updateMany: jest.fn(),
        },
      };
      mockPrismaService.$transaction.mockImplementation(async (fn: any) =>
        fn(txMock),
      );

      const result = await service.transfer('tenant-1', 'e-1', 'new-class-1');

      expect(result).toEqual({ id: 'e-target', status: 'enrolled' });
      expect(txMock.student_enrollments.updateMany).not.toHaveBeenCalled();
    });

    it('closes an active source when the requested target row already exists', async () => {
      mockPrismaService.student_enrollments.findFirst
        .mockResolvedValueOnce({
          id: 'e-source',
          tenant_id: 'tenant-1',
          student_id: 'stu-1',
          academic_year_id: 'ay-1',
          status: 'enrolled',
          transfer_details: null,
        })
        .mockResolvedValueOnce({ id: 'e-target', status: 'enrolled' });
      const txMock = {
        student_enrollments: {
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findFirst: jest
            .fn()
            .mockResolvedValueOnce({ id: 'e-target', status: 'enrolled' })
            .mockResolvedValueOnce({
              id: 'e-source',
              status: 'enrolled',
              transfer_details: null,
            })
            .mockResolvedValueOnce({
              id: 'e-source',
              status: 'transferred',
            }),
        },
      };
      mockPrismaService.$transaction.mockImplementation(async (fn: any) =>
        fn(txMock),
      );

      const result = await service.transfer(
        'tenant-1',
        'e-source',
        'new-class-1',
      );

      expect(result).toEqual({ id: 'e-target', status: 'enrolled' });
      expect(txMock.student_enrollments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'e-source',
            status: { in: ['active', 'enrolled'] },
          }),
          data: expect.objectContaining({ status: 'transferred' }),
        }),
      );
    });

    it('does not report an unrelated target as success for a withdrawn source', async () => {
      mockPrismaService.student_enrollments.findFirst
        .mockResolvedValueOnce({
          id: 'e-source',
          tenant_id: 'tenant-1',
          student_id: 'stu-1',
          academic_year_id: 'ay-1',
          status: 'withdrawn',
          transfer_details: { withdrawal_reason: 'Left school' },
        })
        .mockResolvedValueOnce({ id: 'e-target', status: 'enrolled' });
      const txMock = {
        student_enrollments: {
          findFirst: jest
            .fn()
            .mockResolvedValueOnce({ id: 'e-target', status: 'enrolled' })
            .mockResolvedValueOnce({
              id: 'e-source',
              status: 'withdrawn',
              transfer_details: { withdrawal_reason: 'Left school' },
            }),
          updateMany: jest.fn(),
        },
      };
      mockPrismaService.$transaction.mockImplementation(async (fn: any) =>
        fn(txMock),
      );

      await expect(
        service.transfer('tenant-1', 'e-source', 'new-class-1'),
      ).rejects.toThrow(ConflictException);
      expect(txMock.student_enrollments.updateMany).not.toHaveBeenCalled();
    });

    it('does not close the source when the pre-read target disappears', async () => {
      mockPrismaService.student_enrollments.findFirst
        .mockResolvedValueOnce({
          id: 'e-source',
          tenant_id: 'tenant-1',
          student_id: 'stu-1',
          academic_year_id: 'ay-1',
          status: 'enrolled',
        })
        .mockResolvedValueOnce({ id: 'e-target', status: 'enrolled' });
      const txMock = {
        student_enrollments: {
          findFirst: jest
            .fn()
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({
              id: 'e-source',
              status: 'enrolled',
              transfer_details: null,
            })
            .mockResolvedValueOnce({
              id: 'e-source',
              status: 'transferred',
            }),
          updateMany: jest.fn(),
        },
      };
      mockPrismaService.$transaction.mockImplementation(async (fn: any) =>
        fn(txMock),
      );

      await expect(
        service.transfer('tenant-1', 'e-source', 'new-class-1'),
      ).rejects.toThrow('target enrollment is no longer active');
      expect(txMock.student_enrollments.updateMany).not.toHaveBeenCalled();
    });

    // R86 state-machine: an already-terminal source cannot be re-transferred —
    // the guarded updateMany inside the tx matches 0 rows and Conflicts.
    it('throws Conflict when the source enrolment is no longer active', async () => {
      mockPrismaService.student_enrollments.findFirst
        .mockResolvedValueOnce({
          id: 'e-1',
          tenant_id: 'tenant-1',
          student_id: 'stu-1',
          academic_year_id: 'ay-1',
        })
        .mockResolvedValueOnce(null);
      const txMock = {
        student_enrollments: {
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          create: jest.fn(),
        },
      };
      mockPrismaService.$transaction.mockImplementation(async (fn: any) =>
        fn(txMock),
      );

      await expect(
        service.transfer('tenant-1', 'e-1', 'new-class-1'),
      ).rejects.toThrow(ConflictException);
      expect(txMock.student_enrollments.create).not.toHaveBeenCalled();
    });

    // Capacity: transferring INTO a section at class_sections.capacity must be
    // rejected — the transfer create() would otherwise bypass the same guard
    // create() enforces (recount active target enrolments vs capacity).
    it('rejects a transfer into a section that is at full capacity', async () => {
      mockPrismaService.student_enrollments.findFirst
        .mockResolvedValueOnce({
          id: 'e-1',
          tenant_id: 'tenant-1',
          student_id: 'stu-1',
          academic_year_id: 'ay-1',
        })
        .mockResolvedValueOnce(null); // no existing target enrolment (idempotency)
      const txMock = {
        student_enrollments: {
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'e-1', status: 'transferred' }),
          // target section already holds `capacity` active enrolments.
          count: jest.fn().mockResolvedValue(40),
          create: jest.fn(),
        },
        class_sections: {
          findFirst: jest.fn().mockResolvedValue({ capacity: 40 }),
        },
      };
      mockPrismaService.$transaction.mockImplementation(async (fn: any) =>
        fn(txMock),
      );

      await expect(
        service.transfer('tenant-1', 'e-1', 'new-class-1'),
      ).rejects.toThrow(BadRequestException);
      expect(txMock.student_enrollments.create).not.toHaveBeenCalled();
    });

    // R9-02 regression: a foreign newClassSectionId must 404 before any write —
    // the transfer must not demote the old enrollment then fail to create.
    it('rejects a foreign newClassSectionId without touching enrollments', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue({
        id: 'e-1',
        tenant_id: 'tenant-1',
        student_id: 'stu-1',
        grade_level_id: 'gl-1',
        academic_year_id: 'ay-1',
      });
      mockPrismaService.class_sections.findFirst.mockResolvedValue(null);
      const txMock = {
        student_enrollments: {
          update: jest.fn(),
          create: jest.fn(),
        },
      };
      mockPrismaService.$transaction.mockImplementation(async (fn: any) =>
        fn(txMock),
      );

      await expect(
        service.transfer('tenant-1', 'e-1', 'foreign-section'),
      ).rejects.toThrow(NotFoundException);
      expect(txMock.student_enrollments.update).not.toHaveBeenCalled();
      expect(txMock.student_enrollments.create).not.toHaveBeenCalled();
    });
  });

  describe('findByStudentDetailed', () => {
    it('should return detailed enrollments for a student', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        { id: 'e-1', student_id: 'stu-1' },
      ]);

      const result = await service.findByStudentDetailed(
        'tenant-1',
        READ_SCOPE,
        'stu-1',
      );
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            student_id: 'stu-1',
            tenant_id: 'tenant-1',
          }),
        }),
      );
      expect(result).toHaveLength(1);
    });
  });

  describe('findByClassDetailed', () => {
    it('should return detailed enrollments for a class section', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        { id: 'e-1', class_section_id: 'cs-1' },
      ]);

      const result = await service.findByClassDetailed(
        'tenant-1',
        READ_SCOPE,
        'cs-1',
      );
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            class_section_id: 'cs-1',
            tenant_id: 'tenant-1',
          }),
        }),
      );
      expect(result).toHaveLength(1);
    });
  });

  // EnrollmentsService always forwards `status` to the underlying sub-services,
  // so the default-arg branches on findByClass/findByClassDetailed (lists) +
  // checkExisting (query) are only exercised when those methods are called
  // directly on their respective sub-services.
  describe('Lists + Query default-arg branches', () => {
    let querySvc: EnrollmentsQueryService;
    let listsSvc: EnrollmentsListsService;
    beforeEach(async () => {
      const m = await Test.createTestingModule({
        providers: [
          EnrollmentsQueryService,
          EnrollmentsListsService,
          { provide: PrismaService, useValue: mockPrismaService },
        ],
      }).compile();
      querySvc = m.get<EnrollmentsQueryService>(EnrollmentsQueryService);
      listsSvc = m.get<EnrollmentsListsService>(EnrollmentsListsService);
    });

    it('findByClass default roster matches BOTH enrolled statuses (active + enrolled)', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      await listsSvc.findByClass('tenant-1', READ_SCOPE, 'cs-1');
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['active', 'enrolled'] },
          }),
        }),
      );
    });

    it('findByClass maps the legacy "active" alias to BOTH enrolled statuses', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      await listsSvc.findByClass('tenant-1', READ_SCOPE, 'cs-1', 'active');
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['active', 'enrolled'] },
          }),
        }),
      );
    });

    it('findByClass keeps an explicit non-enrolled status as an exact filter', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      await listsSvc.findByClass('tenant-1', READ_SCOPE, 'cs-1', 'withdrawn');
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'withdrawn' }),
        }),
      );
    });

    it('findByClassDetailed default roster matches BOTH enrolled statuses', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      await listsSvc.findByClassDetailed('tenant-1', READ_SCOPE, 'cs-1');
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['active', 'enrolled'] },
          }),
        }),
      );
    });

    it('findByClassDetailed keeps an explicit non-enrolled status as an exact filter', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      await listsSvc.findByClassDetailed(
        'tenant-1',
        READ_SCOPE,
        'cs-1',
        'transferred',
      );
      expect(
        mockPrismaService.student_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'transferred' }),
        }),
      );
    });

    it('checkExisting defaults to BOTH enrolled statuses (active + enrolled) when omitted', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);
      await querySvc.checkExisting('tenant-1', 's-1', 'cs-1', 'ay-1');
      expect(
        mockPrismaService.student_enrollments.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['active', 'enrolled'] },
          }),
        }),
      );
    });
  });

  describe('promote - no newId for some students (line 474)', () => {
    it('should skip promoted_to update when new enrollment not found for a student', async () => {
      // Re-establish $transaction mock (clearAllMocks resets it)
      mockPrismaService.$transaction.mockImplementation((fn: any) =>
        fn(mockPrismaService),
      );

      mockPrismaService.student_enrollments.findMany
        .mockResolvedValueOnce([
          { id: 'e-1', student_id: 's-1', tenant_id: 'tenant-1' },
        ]) // 1) initial findMany for promote (source roster)
        .mockResolvedValueOnce([]) // 2) partial-overlap pre-existing check (none)
        .mockResolvedValueOnce([]); // 3) new enrollments fetch returns empty

      mockPrismaService.student_enrollments.updateManyAndReturn.mockResolvedValue(
        [{ id: 'e-1', student_id: 's-1', tenant_id: 'tenant-1' }],
      );
      mockPrismaService.student_enrollments.createMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.student_enrollments.update.mockResolvedValue({});

      const result = await service.promote(
        'tenant-1',
        'from-cs',
        'to-cs',
        'gl-1',
        'ay-1',
      );
      // Line 474: if (!newId) return Promise.resolve()
      expect(result).toEqual({ promoted: 0, failed: 1 });
    });
  });

  describe('batchPromote - no newId for some students (line 559)', () => {
    it('should skip promoted_to update when new enrollment not found', async () => {
      // Re-establish $transaction mock (clearAllMocks resets it)
      mockPrismaService.$transaction.mockImplementation((fn: any) =>
        fn(mockPrismaService),
      );

      mockPrismaService.student_enrollments.findMany
        .mockResolvedValueOnce([
          {
            id: 'e-1',
            student_id: 's-1',
            tenant_id: 'tenant-1',
            status: 'enrolled',
          },
        ]) // 1) source-id lookup (existing enrolled rows)
        .mockResolvedValueOnce([]) // 2) partial-overlap pre-existing check (none)
        .mockResolvedValueOnce([]); // 3) new-target re-query - empty => no newId

      mockPrismaService.student_enrollments.createMany.mockResolvedValue({
        count: 1,
      });
      // claim wins the 1 requested row (enrolled→completed before createMany).
      mockPrismaService.student_enrollments.updateManyAndReturn.mockResolvedValue(
        [{ id: 'e-1', student_id: 's-1', tenant_id: 'tenant-1' }],
      );
      mockPrismaService.student_enrollments.update.mockResolvedValue({});

      const result = await service.batchPromote(
        'tenant-1',
        ['e-1'],
        'to-cs',
        'gl-1',
        'ay-1',
        null,
        'src-year',
      );
      // Line 559: if (!newId) return Promise.resolve()
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  // Called without its tenant (or another required) argument, a service method
  // must fail closed before any service_role Prisma query: Prisma drops an
  // `undefined` predicate, so a query that ran would be unscoped.
  function prismaMockFns(value: unknown): jest.Mock[] {
    if (jest.isMockFunction(value)) return [value];
    if (value !== null && typeof value === 'object') {
      return Object.values(value).flatMap(prismaMockFns);
    }
    return [];
  }
  async function expectFailsClosedBeforePrisma(
    invoke: () => unknown,
    refusal: new (...args: never[]) => Error = ForbiddenException,
  ): Promise<void> {
    await expect((async () => invoke())()).rejects.toThrow(refusal);
    for (const fn of prismaMockFns(mockPrismaService)) {
      expect(fn).not.toHaveBeenCalled();
    }
  }

  it('findAll — branch edge cases', async () => {
    await expectFailsClosedBeforePrisma(() => service.findAll(), TypeError);
  });

  it('transfer — branch edge cases', async () => {
    // Refusal path: an enrolment outside the caller's tenant is not found by
    // the tenant-scoped ownership check, and nothing is written.
    mockPrismaService.student_enrollments.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.transfer('tenant-1', 'enr-foreign', 'cs-2'),
    ).rejects.toThrow(NotFoundException);
    expect(
      mockPrismaService.student_enrollments.findFirst,
    ).toHaveBeenCalledWith({
      where: { deleted_at: null, id: 'enr-foreign', tenant_id: 'tenant-1' },
    });
    expect(mockPrismaService.student_enrollments.update).not.toHaveBeenCalled();
    expect(mockPrismaService.student_enrollments.create).not.toHaveBeenCalled();
  });

  it('getStats — branch edge cases', async () => {
    await expectFailsClosedBeforePrisma(() => service.getStats(), TypeError);
  });

  it('batchWithdraw — omitted arguments rejects before any enrollment query or write', async () => {
    await expect(
      Reflect.apply(service.batchWithdraw, service, []),
    ).rejects.toThrow(TypeError);
    expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    expect(
      mockPrismaService.student_enrollments.findMany,
    ).not.toHaveBeenCalled();
    expect(
      mockPrismaService.student_enrollments.updateManyAndReturn,
    ).not.toHaveBeenCalled();
  });

  it('bulkEnroll — propagates a non-Error target lookup rejection without inserting', async () => {
    const failure = 'string error';
    mockPrismaService.students.findMany.mockRejectedValueOnce(failure);

    await expect(
      service.bulkEnroll([
        {
          student_id: 'student-1',
          class_section_id: 'class-1',
          grade_level_id: 'grade-1',
          academic_year_id: 'year-1',
          tenant_id: 'tenant-1',
        },
      ]),
    ).rejects.toBe(failure);
    expect(mockPrismaService.students.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['student-1'] },
        tenant_id: 'tenant-1',
        deleted_at: null,
      },
      select: { id: true },
      take: 1,
    });
    expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
    expect(
      mockPrismaService.student_enrollments.createMany,
    ).not.toHaveBeenCalled();
  });

  // ====================================================================
  // BRANCH COVERAGE: batchWithdraw — per-id failure reporting
  // (enrollment-batch-withdraw.helper.ts; bulkWithdraw no longer exists)
  // ====================================================================
  describe('batchWithdraw — per-id failure reporting', () => {
    it('reports an owned non-active enrollment as not active and an unowned id as not found', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        { id: 'e1' },
      ]);
      mockPrismaService.student_enrollments.updateManyAndReturn.mockResolvedValue(
        [],
      );

      const results = await service.batchWithdraw(
        'tn1',
        ['e1', 'e2'],
        'Reason',
      );

      expect(results).toEqual([
        {
          enrollmentId: 'e1',
          success: false,
          error: 'Enrollment is not active',
        },
        { enrollmentId: 'e2', success: false, error: 'Enrollment not found' },
      ]);
    });
  });

  // Unmatched id (not owned by the tenant) is reported as a failed item with
  // a stable message — partial failure stays a 200 envelope, not an HTTP error.
  describe('batchWithdraw — unmatched id reported as failed', () => {
    it('marks an id absent from the ownership findMany as not found', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
      const result = await service.batchWithdraw('t1', ['e1'], 'test');
      expect(result[0]?.success).toBe(false);
      expect(result[0]?.error).toBe('Enrollment not found');
    });
  });

  // enrollment_date is @db.Date. Writing a raw `new Date()` (a UTC instant)
  // truncates to the UTC calendar day, which is off-by-one for east-of-UTC
  // tenants near local midnight. These lock the written value to the
  // tenant-local calendar date at UTC-midnight. Tenant tz = Africa/Nairobi
  // (UTC+3, no DST) per the mock; at 2026-07-19T22:30Z it is already
  // 2026-07-20 in Nairobi, so the stored date must be 2026-07-20T00:00Z.
  describe('enrollment_date is tenant-local UTC-midnight (@db.Date off-by-one)', () => {
    const UTC_INSTANT = new Date('2026-07-19T22:30:00.000Z');
    const EXPECTED_LOCAL = '2026-07-20T00:00:00.000Z';

    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(UTC_INSTANT);
    });
    afterEach(() => {
      jest.useRealTimers();
    });

    it('buildPromotionInserts writes the passed tenant-local date, not now()', () => {
      const rows = buildPromotionInserts(
        [{ student_id: 's1', tenant_id: 't1' }],
        new Set<string>(),
        {
          toClassSectionId: 'cs',
          toGradeLevelId: 'gl',
          academicYearId: 'ay',
        },
        new Date(EXPECTED_LOCAL),
      );
      expect(rows[0].enrollment_date.toISOString()).toBe(EXPECTED_LOCAL);
      expect(rows[0].enrollment_date.getTime()).not.toBe(UTC_INSTANT.getTime());
    });

    it('bulkEnroll stores the tenant-local calendar date', async () => {
      mockPrismaService.student_enrollments.findMany.mockResolvedValueOnce([]);
      mockPrismaService.student_enrollments.createMany.mockResolvedValue({
        count: 1,
      });
      await service.bulkEnroll([
        {
          student_id: 's1',
          class_section_id: 'cs',
          grade_level_id: 'gl',
          academic_year_id: 'ay',
          tenant_id: 't1',
        },
      ]);
      const arg =
        mockPrismaService.student_enrollments.createMany.mock.calls[0][0];
      expect(arg.data[0].enrollment_date.toISOString()).toBe(EXPECTED_LOCAL);
    });

    it('single create defaults to the tenant-local calendar date', async () => {
      mockPrismaService.student_enrollments.findFirst.mockResolvedValue(null);
      mockPrismaService.student_enrollments.create.mockResolvedValue({
        id: 'e1',
      });

      await service.create({
        student_id: 's1',
        class_section_id: 'cs',
        grade_level_id: 'gl',
        academic_year_id: 'ay',
        tenant_id: 't1',
      });

      const arg = mockPrismaService.student_enrollments.create.mock.calls[0][0];
      expect(arg.data.enrollment_date.toISOString()).toBe(EXPECTED_LOCAL);
      expect(arg.data.enrollment_date.getTime()).not.toBe(
        UTC_INSTANT.getTime(),
      );
    });

    it('batchPromote stores the tenant-local calendar date', async () => {
      const mockTx = {
        student_enrollments: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce([
              {
                id: 'e1',
                student_id: 's1',
                tenant_id: 't1',
                status: 'enrolled',
              },
            ])
            .mockResolvedValueOnce([]) // pre-claim probe
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([{ id: 'ne1', student_id: 's1' }]),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
          updateManyAndReturn: jest
            .fn()
            .mockResolvedValue([
              { id: 'e1', student_id: 's1', tenant_id: 't1' },
            ]),
          update: jest.fn().mockResolvedValue({}),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((fn: any) =>
        fn(withUnlimitedPromotionCapacity(mockTx)),
      );
      await service.batchPromote(
        't1',
        ['e1'],
        'cs',
        'gl',
        'ay',
        null,
        'src-year',
      );
      const arg = mockTx.student_enrollments.createMany.mock.calls[0][0];
      expect(arg.data[0].enrollment_date.toISOString()).toBe(EXPECTED_LOCAL);
      const claimArg =
        mockTx.student_enrollments.updateManyAndReturn.mock.calls[0][0];
      expect(claimArg.data.completion_date.toISOString()).toBe(EXPECTED_LOCAL);
    });
  });
});
