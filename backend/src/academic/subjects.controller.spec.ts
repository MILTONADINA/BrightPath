import {
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { SubjectsController } from './subjects.controller';
import { SubjectsAdminController } from './subjects-admin.controller';
import { SubjectsEnrollmentsController } from './subjects-enrollments.controller';
import { SubjectsEnrollmentsService } from './subjects-enrollments.service';
import { SubjectOptionGroupsService } from './subject-option-groups.service';
import { SubjectDefinitionsService } from './subject-definitions.service';
import { PrismaService } from '../prisma/prisma.service';

const makeOptionGroupsMock = () => ({
  list: jest.fn().mockResolvedValue([{ id: 'og1', name: 'Sciences' }]),
  create: jest.fn().mockResolvedValue({ id: 'og2', name: 'Humanities' }),
});

// R73-10/14: enrollStudent's FK-guard + idempotent create moved into
// SubjectsEnrollmentsService (tested in subjects-enrollments.service.spec).
// The controller now just delegates, so these specs mock the service.
const makeEnrollMock = () => ({
  enroll: jest.fn().mockResolvedValue({ id: 'e1' }),
});
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

/**
 * F0530: the subject delete guard counts every live cascade child in ONE raw
 * SQL statement (six of the fourteen have no Prisma model, so delegate counts
 * cannot see them). These helpers let the mock tell the FOR UPDATE lock query
 * apart from the dependent-count query.
 */
const subjectRawSql = (arg: unknown): string => {
  const q = arg as { strings?: string[]; sql?: string };
  return Array.isArray(q?.strings)
    ? q.strings.join(' ? ')
    : String(q?.sql ?? arg);
};
const isLockQuery = (arg: unknown) => subjectRawSql(arg).includes('FOR UPDATE');
/** Result of the dependent-count query; reset per test. */
let subjectCountRows: unknown = [{ total: BigInt(0) }];

// Proxy helper: merge controllers so existing tests calling ctrl.getStudentEnrollments etc. still work
function mergeCtrls(...ctrls: any[]): any {
  const merged = Object.assign(Object.create(null), ...ctrls);
  for (const ctrl of ctrls) {
    for (const key of Object.getOwnPropertyNames(Object.getPrototypeOf(ctrl))) {
      if (key !== 'constructor' && typeof ctrl[key] === 'function') {
        merged[key] = ctrl[key].bind(ctrl);
      }
    }
  }
  return merged;
}

describe('SubjectsController', () => {
  let controller: SubjectsController &
    SubjectsAdminController &
    SubjectsEnrollmentsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        SubjectsController,
        SubjectsAdminController,
        SubjectsEnrollmentsController,
      ],
      providers: [
        { provide: PrismaService, useValue: {} },
        SubjectDefinitionsService,
        { provide: SubjectsEnrollmentsService, useValue: makeEnrollMock() },
        {
          provide: SubjectOptionGroupsService,
          useValue: makeOptionGroupsMock(),
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = mergeCtrls(
      module.get<SubjectsController>(SubjectsController),
      module.get<SubjectsAdminController>(SubjectsAdminController),
      module.get<SubjectsEnrollmentsController>(SubjectsEnrollmentsController),
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('CRUD operations', () => {
    let ctrl: SubjectsController &
      SubjectsAdminController &
      SubjectsEnrollmentsController;
    const mockPrisma = {
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'school-a' }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
      subjects: {
        findMany: jest.fn().mockResolvedValue([{ id: 's1', name: 'Math' }]),
        count: jest.fn().mockResolvedValue(1),
        groupBy: jest
          .fn()
          .mockResolvedValue([{ category: 'core', _count: { _all: 1 } }]),
        findFirst: jest.fn().mockResolvedValue({
          id: 's1',
          name: 'Math',
          needs_school_assignment: false,
          organization_id: 'org1',
        }),
        create: jest.fn().mockResolvedValue({ id: 's2', name: 'Science' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      // F0530: dependents are counted by raw SQL, not count delegates.
      $queryRaw: jest.fn((q: unknown) =>
        Promise.resolve(isLockQuery(q) ? [{ id: 's1' }] : subjectCountRows),
      ),
      $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(mockPrisma)),
      // R16-01: enrollStudent FK-guards the body studentId. Default to an
      // in-tenant student so the existing enroll test reaches the create.
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'stu1', organization_id: 'school-a' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      student_course_enrollments: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue({
          id: 'e1',
          students: { organization_id: 'school-a' },
        }),
        create: jest.fn().mockResolvedValue({ id: 'e1' }),
        delete: jest.fn().mockResolvedValue({ id: 'e1' }),
      },
    };

    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as any;
    const mockEnroll = makeEnrollMock();
    const mockOptionGroups = makeOptionGroupsMock();

    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [
          SubjectsController,
          SubjectsAdminController,
          SubjectsEnrollmentsController,
        ],
        providers: [
          { provide: PrismaService, useValue: mockPrisma },
          SubjectDefinitionsService,
          { provide: SubjectsEnrollmentsService, useValue: mockEnroll },
          { provide: SubjectOptionGroupsService, useValue: mockOptionGroups },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .compile();
      ctrl = mergeCtrls(
        mod.get<SubjectsController>(SubjectsController),
        mod.get<SubjectsAdminController>(SubjectsAdminController),
        mod.get<SubjectsEnrollmentsController>(SubjectsEnrollmentsController),
      );
      jest.clearAllMocks();
      // Default: the subject is unreferenced, so the legitimate delete works.
      subjectCountRows = [{ total: BigInt(0) }];
    });

    it('findAll should return subjects scoped to tenant and to a school (FR-013 quarantine excluded)', async () => {
      const result = await ctrl.findAll(req);
      expect(mockPrisma.subjects.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1', needs_school_assignment: false },
        }),
      );
      expect(result).toEqual({
        data: [{ id: 's1', name: 'Math' }],
        meta: { total: 1, limit: 25, hasMore: false, nextCursor: null },
        categoryCounts: [{ category: 'core', count: 1 }],
      });
    });

    it('returns a keyset page and authoritative total beyond the old 200-row ceiling (FR-002)', async () => {
      mockPrisma.subjects.findMany.mockResolvedValueOnce([
        { id: 's201', name: 'Zulu' },
      ]);
      mockPrisma.subjects.count.mockResolvedValueOnce(201);
      mockPrisma.subjects.groupBy.mockResolvedValueOnce([
        { category: 'core', _count: { _all: 201 } },
      ]);

      const after = '00000000-0000-4000-8000-000000000200';
      const result = await ctrl.findAll(req, { after, limit: 100 });

      expect(mockPrisma.subjects.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: { gt: after } }),
          take: 101,
          orderBy: { id: 'asc' },
        }),
      );
      expect(result.meta).toEqual({
        total: 201,
        limit: 100,
        hasMore: false,
        nextCursor: null,
      });
      expect(result.categoryCounts).toEqual([{ category: 'core', count: 201 }]);
    });

    it('findOne should return subject by id and tenant, and not a quarantined subject (FR-013)', async () => {
      await ctrl.findOne('s1', req);
      expect(mockPrisma.subjects.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 's1', tenant_id: 't1', needs_school_assignment: false },
        }),
      );
    });

    it('create writes the subject into one school and tenant (FR-013, BP-ACADEMIC-SUBJECT-001)', async () => {
      // No prior intent and no active code holder: the create is a first effect.
      mockPrisma.subjects.findFirst.mockResolvedValueOnce(null);
      mockPrisma.subjects.findMany.mockResolvedValueOnce([]);
      await ctrl.create(req, {
        intent_id: '66666666-6666-4666-8666-666666666666',
        organization_id: 'school-a',
        name: 'Science',
        code: 'SCI1',
      });
      expect(mockPrisma.subjects.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: 'Science',
            tenant_id: 't1',
            organization_id: 'school-a',
            code_normalized: 'SCI1',
          }),
        }),
      );
    });

    it('update should scope to tenant', async () => {
      await ctrl.update('s1', req, { name: 'Biology' } as any);
      expect(mockPrisma.subjects.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 's1', tenant_id: 't1', needs_school_assignment: false },
        }),
      );
    });

    it('remove should scope to tenant', async () => {
      await ctrl.remove('s1', req);
      // R9-10 / F0530: dependent rows are counted (tenant-scoped) before any
      // delete, in one statement covering every live cascade child.
      const countSql = subjectRawSql(mockPrisma.$queryRaw.mock.calls[1][0]);
      for (const table of [
        'grades',
        'class_subjects',
        'subject_assignments',
        'online_quizzes',
        'practical_assessments',
        'discussion_forums',
      ])
        expect(countSql).toContain(`public.${table}`);
      expect(countSql).toContain('subject_id =');
      expect(countSql).toContain('tenant_id =');
      expect(mockPrisma.subjects.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 's1', tenant_id: 't1' } }),
      );
    });

    it('remove throws ConflictException and does NOT deleteMany when a dependent record exists', async () => {
      // R9-10 guard branch: a subject with any cascade dependent referencing it
      // must not be hard-deleted (avoids a silent cascade wipe of grades,
      // quiz attempts and practical scores). Any dependent blocks the delete.
      subjectCountRows = [{ total: BigInt(2) }];
      await expect(ctrl.remove('s1', req)).rejects.toThrow(ConflictException);
      expect(mockPrisma.subjects.deleteMany).not.toHaveBeenCalled();
    });

    it('getStudentEnrollments should query by studentId scoped to tenant', async () => {
      // R5-06: the read is tenant-scoped (the service-role connection bypasses
      // RLS, so the tenant filter is the only isolation barrier) and bounds
      // the result set with an explicit take.
      await ctrl.getStudentEnrollments(req, 'stu1');
      expect(
        mockPrisma.student_course_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { student_id: 'stu1', tenant_id: 't1' },
          include: { courses: true },
          take: 500,
        }),
      );
    });

    it('listOptionGroups delegates to the option-groups service with sub', async () => {
      const res = await ctrl.listOptionGroups(req);
      expect(mockOptionGroups.list).toHaveBeenCalledWith('u1');
      expect(res).toEqual([{ id: 'og1', name: 'Sciences' }]);
    });

    it('createOptionGroup delegates to the option-groups service with sub + dto', async () => {
      const dto = {
        name: 'Humanities',
        min_selections: 1,
        max_selections: 2,
        applicable_levels: ['grade_7'],
      } as any;
      await ctrl.createOptionGroup(dto, req);
      expect(mockOptionGroups.create).toHaveBeenCalledWith('u1', dto);
    });

    it('rejects school-scoped writes to tenant-global option groups', () => {
      const scopedReq = {
        user: { sub: 'u1', tenant_id: 't1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      } as any;

      expect(() =>
        ctrl.createOptionGroup({ name: 'Humanities' } as any, scopedReq),
      ).toThrow('Tenant-wide authority is required');
      expect(mockOptionGroups.create).not.toHaveBeenCalled();
    });

    it('enrollStudent delegates to the service with the caller tenant', async () => {
      await ctrl.enrollStudent(req, {
        studentId: 'stu1',
        courseId: 'c1',
      } as any);
      expect(mockEnroll.enroll).toHaveBeenCalledWith('t1', 'u1', {
        studentId: 'stu1',
        courseId: 'c1',
      });
    });

    // R16-01: the foreign-tenant FK guard now lives in
    // SubjectsEnrollmentsService; the controller propagates its rejection.
    it('enrollStudent propagates a service rejection (foreign-tenant guard)', async () => {
      mockEnroll.enroll.mockRejectedValueOnce(
        new NotFoundException('Student not found'),
      );
      await expect(
        ctrl.enrollStudent(req, {
          studentId: 'foreign',
          courseId: 'c1',
        } as any),
      ).rejects.toThrow('not found');
    });

    it('withdrawStudent verifies tenant ownership before deleting by id', async () => {
      // R5-06: a caller must not be able to delete another tenant's enrollment
      // by passing a foreign id. A tenant-scoped findFirst is the isolation
      // barrier (service-role bypasses RLS); only then is the row deleted.
      await ctrl.withdrawStudent(req, 'e1');
      expect(
        mockPrisma.student_course_enrollments.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'e1', tenant_id: 't1' },
          // grade/credits_earned come back too: the delete is refused when
          // either is recorded (enrollment-delete-guard).
          select: { id: true, grade: true, credits_earned: true },
        }),
      );
      expect(mockPrisma.student_course_enrollments.delete).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'e1' } }),
      );
    });
  });

  // ========== BRANCH COVERAGE — falsy tenant_id arms ==========
  describe('falsy tenant_id branches', () => {
    let ctrl2: SubjectsController &
      SubjectsAdminController &
      SubjectsEnrollmentsController;
    const mockPrisma2 = {
      subjects: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'x' }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      // A falsy tenant is refused before the guard runs, so no count is needed.
      $queryRaw: jest.fn().mockResolvedValue([{ id: 's1' }]),
      $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(mockPrisma2)),
      // R16-01: enrollStudent FK-guards the body studentId before the create.
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu1' }) },
      student_course_enrollments: {
        create: jest.fn().mockResolvedValue({ id: 'e1' }),
      },
    };
    const falsyReq = { user: { sub: 'u1', tenant_id: '', id: 'u1' } } as any;
    const mockEnroll2 = makeEnrollMock();

    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [
          SubjectsController,
          SubjectsAdminController,
          SubjectsEnrollmentsController,
        ],
        providers: [
          { provide: PrismaService, useValue: mockPrisma2 },
          SubjectDefinitionsService,
          { provide: SubjectsEnrollmentsService, useValue: mockEnroll2 },
          {
            provide: SubjectOptionGroupsService,
            useValue: makeOptionGroupsMock(),
          },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .compile();
      ctrl2 = mergeCtrls(
        mod.get<SubjectsController>(SubjectsController),
        mod.get<SubjectsAdminController>(SubjectsAdminController),
        mod.get<SubjectsEnrollmentsController>(SubjectsEnrollmentsController),
      );
    });

    it('findAll fails closed for a tenant-less caller with an empty page', async () => {
      // Tenant-less profile must NOT see every tenant's catalog. Mirror the
      // finance query services: no concrete tenant_id => empty result, no query.
      const result = await ctrl2.findAll(falsyReq);
      expect(result).toEqual({
        data: [],
        meta: { total: 0, limit: 25, hasMore: false, nextCursor: null },
        categoryCounts: [],
      });
      expect(mockPrisma2.subjects.findMany).not.toHaveBeenCalled();
    });

    it('findOne fails closed for a tenant-less caller (404 without querying, INV-TENANCY-013)', async () => {
      await expect(ctrl2.findOne('s1', falsyReq)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(mockPrisma2.subjects.findFirst).not.toHaveBeenCalled();
    });

    it('R65: update with falsy tenant_id fails closed (no write)', async () => {
      await expect(
        ctrl2.update('s1', falsyReq, { name: 'Bio' } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma2.subjects.updateMany).not.toHaveBeenCalled();
    });

    it('R65: remove with falsy tenant_id fails closed (no delete)', async () => {
      await expect(ctrl2.remove('s1', falsyReq)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(mockPrisma2.subjects.deleteMany).not.toHaveBeenCalled();
    });

    it('enrollStudent with falsy tenant_id fails closed (no enrol)', async () => {
      await expect(async () =>
        ctrl2.enrollStudent(falsyReq, {
          studentId: 'stu1',
          courseId: 'c1',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockEnroll2.enroll).not.toHaveBeenCalled();
    });
  });
});
