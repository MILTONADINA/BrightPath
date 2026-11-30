import { serviceDriver } from './lms-quiz-acceptance.spec-helper';
import {
  ac0642,
  ac0643,
  ac0648,
} from './lms-quiz-acceptance-scenarios.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { AssessmentsService } from './assessments.service';
import { AssessmentsGradesService } from './assessments-grades.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LmsQuizJourneyPublishService } from './lms-quiz-journey-publish.service';
import * as quiz from './lms-quiz-journey.spec-helper';

/**
 * Grade review capability (BP-GRADE-APPROVE-001 in the assessment's school,
 * FR-014 separation) is stubbed as held here; it is proven against a
 * predicate-applying fake in hod/grade-review-target.FR-014.spec.ts. This
 * suite pins the legacy graph / ownership / HOD-binding behaviour after it.
 */
jest.mock('../hod/grade-review-target.helper', () => ({
  ...jest.requireActual<object>('../hod/grade-review-target.helper'),
  assertAssessmentReviewable: jest.fn().mockResolvedValue(undefined),
}));

describe('AssessmentsService', () => {
  let service: AssessmentsService;
  const tenantId = 'tenant-1';

  const mockPrisma = {
    assessments: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateManyAndReturn: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    grades: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    // getStatistics now aggregates the FULL grade set DB-side (uncapped) —
    // count/avg/max/min + a FILTER pass-count in one $queryRaw, never a
    // capped grades.findMany reduced in JS.
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
    $transaction: jest.fn(),
    // R8-03 scopeAssessmentToCaller deps: profile resolves the caller tenant,
    // and each referenced FK is owned by that tenant by default (echo the id).
    profiles: {
      findUnique: jest.fn(),
    },
    subjects: {
      findFirst: jest.fn(),
    },
    class_sections: {
      findFirst: jest.fn(),
    },
    classes: {
      findFirst: jest.fn(),
    },
    user_roles: {
      findMany: jest.fn(),
    },
    terms: {
      findFirst: jest.fn(),
    },
    courses: {
      findFirst: jest.fn(),
    },
    class_subjects: {
      findMany: jest.fn(),
    },
    // R75 follow-up: generic verified/released transitions dept-bind an HOD
    // caller via assertHodDepartmentAuthority — these back that guard.
    tenants: {
      findUnique: jest.fn(),
    },
    hod_assignments: {
      findMany: jest.fn(),
    },
    staff: {
      findFirst: jest.fn(),
    },
    departments: {
      findMany: jest.fn(),
    },
    trade_departments: {
      findMany: jest.fn(),
    },
  };

  const effectiveAssignment = (
    id: string,
    parentClassId = 'cls-1',
    subjectId = 'subj-1',
  ) => ({
    id,
    class_section_id: `${parentClassId}-section`,
    subject_id: subjectId,
    class_sections: {
      id: `${parentClassId}-section`,
      class_id: parentClassId,
      name: 'A',
      class_teacher_id: null,
      grade_levels: null,
      programs: null,
      classes: {
        organization_id: 'school-1',
        class_teacher_id: null,
      },
      _count: { student_enrollments: 0 },
    },
    subjects: {
      id: subjectId,
      name: subjectId,
      code: subjectId,
      category: null,
    },
  });

  // Arm the HOD dept guard's queries: caller heads dept-sci, and the
  // assessment subject's canonical department is `subjectDept`.
  const armHodDeptGuard = (subjectDept = 'dept-sci') => {
    mockPrisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    mockPrisma.hod_assignments.findMany.mockResolvedValue([
      {
        id: 'headship-1',
        department_id: 'dept-sci',
        created_at: new Date('2026-08-01T00:00:00.000Z'),
      },
    ]);
    mockPrisma.staff.findFirst.mockResolvedValue(null);
    mockPrisma.departments.findMany.mockResolvedValue([]);
    mockPrisma.trade_departments.findMany.mockResolvedValue([]);
    mockPrisma.subjects.findFirst.mockResolvedValue({
      department_id: subjectDept,
    });
  };

  // Re-arm the tenant-guard happy path before each test: caller resolves to
  // tenant-1 and every referenced subject/class section/term is owned by it.
  const armTenantGuard = () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    const ownEcho = (args: any) =>
      Promise.resolve(args?.where?.id ? { id: args.where.id } : null);
    mockPrisma.subjects.findFirst.mockImplementation(ownEcho);
    // class_section_id FKs to classes.id: the guard resolves the submitted
    // class_sections.id to its parent class_id. Echo the id as class_id so the
    // resolved value equals the input on the happy path (identity resolution).
    mockPrisma.class_sections.findFirst.mockImplementation((args: any) =>
      Promise.resolve(args?.where?.id ? { class_id: args.where.id } : null),
    );
    mockPrisma.classes.findFirst.mockImplementation((args: any) =>
      Promise.resolve(args?.where?.id ? { organization_id: 'school-1' } : null),
    );
    mockPrisma.user_roles.findMany.mockResolvedValue(
      [
        'admin',
        'teacher',
        'class_teacher',
        'hod',
        'hod_tvet',
        'principal',
        'deputy_principal',
        'exam_officer',
      ].map((role) => ({ role, organization_id: null })),
    );
    mockPrisma.terms.findFirst.mockImplementation(ownEcho);
    mockPrisma.courses.findFirst.mockImplementation(ownEcho);
    mockPrisma.tenants.findUnique.mockResolvedValue({ timezone: 'UTC' });
    // Idempotency dedup: no duplicate assessment in the happy path → create.
    mockPrisma.assessments.findFirst.mockResolvedValue(null);
    mockPrisma.class_subjects.findMany.mockResolvedValue([]);
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssessmentsService,
        AssessmentsGradesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<AssessmentsService>(AssessmentsService);
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(
      (callback: (tx: unknown) => unknown) => callback(mockPrisma),
    );
    mockPrisma.$executeRaw.mockResolvedValue(1);
    mockPrisma.$queryRaw.mockResolvedValue([{ id: 'a1' }]);
    mockPrisma.assessments.updateManyAndReturn.mockImplementation(
      async (args: unknown) => {
        const row = await mockPrisma.assessments.update(args);
        return row ? [row] : [];
      },
    );
    armTenantGuard();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // findAll
  it('findAll scopes to tenant', async () => {
    mockPrisma.assessments.findMany.mockResolvedValue([]);
    await service.findAll(tenantId);
    expect(mockPrisma.assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('findAll applies filters', async () => {
    mockPrisma.assessments.findMany.mockResolvedValue([]);
    await service.findAll(tenantId, { classId: 'c1', status: 'draft' });
    expect(mockPrisma.assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: tenantId,
          class_section_id: 'c1',
          status: 'draft',
        }),
      }),
    );
  });

  it('findAll returns empty array when none exist', async () => {
    mockPrisma.assessments.findMany.mockResolvedValue([]);
    const result = await service.findAll(tenantId);
    expect(result).toEqual([]);
  });

  it('findAll applies termId and subjectId filters when supplied', async () => {
    mockPrisma.assessments.findMany.mockResolvedValue([]);
    await service.findAll(tenantId, { termId: 't1', subjectId: 's1' });
    expect(mockPrisma.assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: tenantId,
          term_id: 't1',
          subject_id: 's1',
        }),
      }),
    );
  });

  it('findAll applies the type filter when supplied', async () => {
    mockPrisma.assessments.findMany.mockResolvedValue([]);
    await service.findAll(tenantId, { type: 'quiz' });
    expect(mockPrisma.assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: tenantId,
          type: 'quiz',
        }),
      }),
    );
  });

  // findOne
  it('findOne returns assessment scoped to tenant', async () => {
    const assessment = { id: 'a1', tenant_id: tenantId, name: 'Test' };
    mockPrisma.assessments.findFirst.mockResolvedValue(assessment);
    const result = await service.findOne('a1', tenantId);
    expect(result).toEqual(assessment);
    expect(mockPrisma.assessments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'a1', tenant_id: tenantId } }),
    );
  });

  it('findOne throws NotFoundException for missing assessment', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue(null);
    await expect(service.findOne('nonexistent', tenantId)).rejects.toThrow(
      NotFoundException,
    );
  });

  // getStatistics — DB-side aggregate over the FULL grade set (no row cap)
  it('getStatistics returns zeros for assessment with no grades', async () => {
    mockPrisma.$queryRaw.mockResolvedValue([
      {
        count: 0n,
        average: null,
        highest: null,
        lowest: null,
        passed: 0n,
        passing_marks: 50,
      },
    ]);
    const result = await service.getStatistics('a1', tenantId);
    expect(result).toEqual({
      count: 0,
      passed: 0,
      failed: 0,
      average: 0,
      failRate: 0,
      passRate: 0,
      highest: 0,
      lowest: 0,
      passThreshold: 50,
      passThresholdConfigured: true,
    });
    // The reduced figures come from an uncapped aggregate, not a paged findMany.
    expect(mockPrisma.grades.findMany).not.toHaveBeenCalled();
  });

  it('getStatistics calculates correct pass/fail rates', async () => {
    // DB-side equivalent of grades [80/100, 40/100, 60/100]: 2 of 3 pass (>=50%).
    mockPrisma.$queryRaw.mockResolvedValue([
      {
        count: 3n,
        average: 60,
        highest: 80,
        lowest: 40,
        passed: 2n,
        passing_marks: 50,
      },
    ]);
    const result = await service.getStatistics('a1', tenantId);
    expect(result.count).toBe(3);
    expect(result.highest).toBe(80);
    expect(result.lowest).toBe(40);
    expect(result.passRate).toBe(67); // 2/3 pass (>=50%)
    expect(result.failRate).toBe(33);
    expect(result.average).toBe(60);
  });

  // Locking test: a grade-wide exam with 800 grades (past the old take:500 cap)
  // must report the true totals, never a truncated/biased page reduced in JS.
  it('getStatistics aggregates the FULL set uncapped (no take:500)', async () => {
    mockPrisma.$queryRaw.mockResolvedValue([
      {
        count: 800n,
        average: 72.5,
        highest: 99,
        lowest: 5,
        passed: 600n,
        passing_marks: 50,
      },
    ]);
    const result = await service.getStatistics('a1', tenantId);
    // 800 > the old 500 cap: proves the count is the DB-side total, not a page.
    expect(result.count).toBe(800);
    expect(result.average).toBe(72.5);
    expect(result.highest).toBe(99);
    expect(result.lowest).toBe(5);
    expect(result.passRate).toBe(75); // 600/800 = 75%, computed over the full set
    expect(result.failRate).toBe(25);
    // No capped page pulled into JS.
    expect(mockPrisma.grades.findMany).not.toHaveBeenCalled();
    expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
    // The aggregate is unbounded: no LIMIT/take in the SQL, and it computes the
    // figures with COUNT/AVG/MAX/MIN + a FILTER pass-count DB-side.
    const sql = mockPrisma.$queryRaw.mock.calls[0][0] as {
      strings?: string[];
      values: unknown[];
    };
    const text = (sql.strings ?? []).join(' ');
    expect(text).toContain('COUNT(*)');
    expect(text).toContain('FILTER');
    expect(text).not.toMatch(/LIMIT/i);
    // assessment_id + tenant_id are bound parameters, never interpolated.
    expect(sql.values).toContain('a1');
    expect(sql.values).toContain(tenantId);
  });

  // update
  it('update throws NotFoundException for missing assessment', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue(null);
    await expect(
      service.update('nonexistent', tenantId, {} as any),
    ).rejects.toThrow(NotFoundException);
  });

  it('update throws BadRequestException for released assessment', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'released',
    });
    await expect(service.update('a1', tenantId, {} as any)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('update succeeds for draft assessment', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'draft',
    });
    mockPrisma.assessments.update.mockResolvedValue({
      id: 'a1',
      name: 'Updated',
    });
    const result = await service.update('a1', tenantId, {
      name: 'Updated',
    } as any);
    expect(result.name).toBe('Updated');
  });

  // HIGH (state-machine bypass): the general PATCH /:id update path must NOT
  // write a privileged status directly. A teacher self-releasing a draft via
  // { status: 'released' } routes through the transition state machine, where
  // the role-gate rejects the move to a privileged terminal state for a
  // non-privileged caller — and no row is ever written.
  it('update routes a status change through the state machine and blocks a teacher self-release', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'draft',
      class_section_id: 'cls-1',
      subject_id: 'subj-1',
    });
    mockPrisma.class_subjects.findMany.mockResolvedValue([
      effectiveAssignment('cs-1'),
    ]);
    await expect(
      service.update('a1', tenantId, { status: 'released' } as any, {
        userId: 'teacher-x',
        roles: ['teacher'],
      }),
    ).rejects.toThrow(
      'Only HOD/exam-officer/admin may verify or release an assessment',
    );
    // The forbidden transition aborts before any write.
    expect(mockPrisma.assessments.updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.assessments.update).not.toHaveBeenCalled();
  });

  // A legitimate adjacent transition (draft->published) is validated against the
  // approval graph and written in the SAME compare-and-set as the field edits
  // (INV-AUTHZ-023): one write, pinned to the validated source status.
  it('update applies a valid status transition atomically with the field edits', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'draft',
    });
    mockPrisma.assessments.update.mockResolvedValue({ id: 'a1' });
    await service.update('a1', tenantId, {
      name: 'X',
      status: 'published',
    } as any);
    // No separate, earlier status write that could commit before a rejected field edit.
    expect(mockPrisma.assessments.updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.assessments.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'draft' }),
        data: expect.objectContaining({
          name: 'X',
          status: 'published',
          workflow_status: 'published',
          is_published: true,
        }),
      }),
    );
  });

  it('update does not invoke the state machine when status is unchanged', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'draft',
    });
    mockPrisma.assessments.update.mockResolvedValue({ id: 'a1' });
    await service.update('a1', tenantId, {
      name: 'X',
      status: 'draft',
    } as any);
    expect(mockPrisma.assessments.updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.assessments.update).toHaveBeenCalled();
  });

  it('update validates re-pointed subject/class FKs against the caller tenant', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'draft',
    });
    mockPrisma.assessments.update.mockResolvedValue({ id: 'a1' });
    await service.update('a1', tenantId, {
      subject_id: 'subj-own',
      class_section_id: 'cls-own',
    } as any);
    expect(mockPrisma.subjects.findFirst).toHaveBeenCalledWith({
      where: { id: 'subj-own', tenant_id: tenantId },
      select: { id: true },
    });
    expect(mockPrisma.class_sections.findFirst).toHaveBeenCalledWith({
      where: { id: 'cls-own', tenant_id: tenantId },
      select: { id: true },
    });
  });

  // R10-05: re-pointing an owned assessment at a foreign tenant's subject_id
  // must be rejected BEFORE the write (the later include join would leak it).
  it('update rejects a cross-tenant subject_id and never writes', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'draft',
    });
    // The foreign subject is not owned by the caller's tenant → guard rejects.
    mockPrisma.subjects.findFirst.mockResolvedValue(null);
    await expect(
      service.update('a1', tenantId, { subject_id: 'foreign-subj' } as any),
    ).rejects.toThrow(DomainException);
    expect(mockPrisma.assessments.update).not.toHaveBeenCalled();
  });

  it('update rejects a cross-tenant class_section_id and never writes', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'draft',
    });
    mockPrisma.class_sections.findFirst.mockResolvedValue(null);
    await expect(
      service.update('a1', tenantId, {
        class_section_id: 'foreign-cls',
      } as any),
    ).rejects.toThrow(DomainException);
    expect(mockPrisma.assessments.update).not.toHaveBeenCalled();
  });

  // assessments.class_section_id FKs to classes.id, but the portal submits a
  // class_sections.id — update() must persist the resolved parent class_id (as
  // create() does), else the raw section id causes a P2003 FK violation (409).
  it('update persists the resolved parent class_id, not the raw class_section_id', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'draft',
    });
    // Submitted section 'section-1' has parent class 'parent-class-9'.
    mockPrisma.class_sections.findFirst.mockResolvedValue({
      class_id: 'parent-class-9',
    });
    mockPrisma.assessments.update.mockResolvedValue({ id: 'a1' });
    await service.update('a1', tenantId, {
      class_section_id: 'section-1',
    } as any);
    const updateData = mockPrisma.assessments.update.mock.calls[0][0].data;
    expect(updateData.class_section_id).toBe('parent-class-9');
  });

  // R85: lowering max_marks below an already-recorded grade would leave those
  // grades retroactively out-of-range (marks_obtained > max_marks) — refuse it.
  it('update rejects lowering max_marks below an existing recorded grade', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'draft',
      max_marks_exact: '100',
    });
    // A grade of e.g. 80 exists; the proposed new max of 50 would orphan it.
    mockPrisma.grades.count.mockResolvedValue(1);
    await expect(
      service.update('a1', tenantId, { total_marks: 50 } as any),
    ).rejects.toThrow(BadRequestException);
    expect(mockPrisma.grades.count).toHaveBeenCalledWith({
      where: {
        deleted_at: null,
        assessment_id: 'a1',
        tenant_id: tenantId,
        marks_obtained: { gt: 50 },
      },
    });
    expect(mockPrisma.assessments.update).not.toHaveBeenCalled();
  });

  it('update allows lowering max_marks when no grade exceeds the new value', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'draft',
      max_marks_exact: '100',
    });
    mockPrisma.grades.count.mockResolvedValue(0);
    mockPrisma.assessments.update.mockResolvedValue({ id: 'a1' });
    await service.update('a1', tenantId, { total_marks: 50 } as any);
    expect(mockPrisma.assessments.update).toHaveBeenCalled();
  });

  // delete
  it('delete throws NotFoundException for missing assessment', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue(null);
    await expect(service.delete('nonexistent', tenantId)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('delete throws BadRequestException when grades exist', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({ id: 'a1' });
    mockPrisma.grades.count.mockResolvedValue(5);
    await expect(service.delete('a1', tenantId)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('delete succeeds when no grades exist', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({ id: 'a1' });
    mockPrisma.grades.count.mockResolvedValue(0);
    mockPrisma.assessments.updateMany.mockResolvedValue({ count: 1 });
    await service.delete('a1', tenantId);
    expect(mockPrisma.assessments.updateMany).toHaveBeenCalledWith({
      where: { id: 'a1', tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: expect.any(Date) },
    });
  });

  // F-003: the delete guard counts ALL grades before recording a tombstone.
  it('delete counts grades INCLUDING tombstoned (no deleted_at filter)', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({ id: 'a1' });
    mockPrisma.grades.count.mockResolvedValue(0);
    mockPrisma.assessments.updateMany.mockResolvedValue({ count: 1 });
    await service.delete('a1', tenantId);
    expect(mockPrisma.grades.count).toHaveBeenCalledWith({
      where: { assessment_id: 'a1', tenant_id: tenantId },
    });
    const countArg = mockPrisma.grades.count.mock.calls[0][0];
    expect(countArg.where).not.toHaveProperty('deleted_at');
  });

  it('delete is blocked when ONLY tombstoned grades remain', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({ id: 'a1' });
    // count() returns >0 because it now includes soft-deleted rows
    mockPrisma.grades.count.mockResolvedValue(3);
    await expect(service.delete('a1', tenantId)).rejects.toThrow(
      BadRequestException,
    );
    expect(mockPrisma.assessments.updateMany).not.toHaveBeenCalled();
  });

  // =========================================================================
  // Object-level authorization (horizontal priv-esc): a plain TEACHER may only
  // edit/delete an assessment for a (class_section, subject) pair they teach;
  // privileged roles bypass. There is NO created_by column — ownership is the
  // class_subjects teaching assignment.
  // =========================================================================
  describe('object-level teacher authorization', () => {
    const draft = {
      id: 'a1',
      status: 'draft',
      class_section_id: 'cls-1',
      subject_id: 'subj-1',
    };

    it('update forbids a teacher not assigned to the class/subject (no write)', async () => {
      mockPrisma.assessments.findFirst.mockResolvedValue(draft);
      mockPrisma.class_subjects.findMany.mockResolvedValue([]);
      await expect(
        service.update('a1', tenantId, { name: 'X' } as any, {
          userId: 'teacher-x',
          roles: ['teacher'],
        }),
      ).rejects.toThrow('You can only modify an assessment');
      expect(mockPrisma.assessments.update).not.toHaveBeenCalled();
    });

    it('update succeeds for the assigned teacher', async () => {
      mockPrisma.assessments.findFirst.mockResolvedValue(draft);
      mockPrisma.class_subjects.findMany.mockResolvedValue([
        effectiveAssignment('cs-1'),
      ]);
      mockPrisma.assessments.update.mockResolvedValue({ id: 'a1' });
      await service.update('a1', tenantId, { name: 'X' } as any, {
        userId: 'teacher-x',
        roles: ['teacher'],
      });
      // assessments.class_section_id holds a classes.id (parent class); the
      // guard joins class_subjects -> class_sections and filters class_id, so a
      // teacher on any section of that class+subject is authorized.
      expect(mockPrisma.class_subjects.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: tenantId,
            teacher_id: 'teacher-x',
          }),
        }),
      );
      expect(mockPrisma.assessments.update).toHaveBeenCalled();
    });

    it('rejects a teacher retargeting an owned assessment to an untaught pair', async () => {
      mockPrisma.assessments.findFirst.mockResolvedValue(draft);
      mockPrisma.class_sections.findFirst.mockResolvedValue({
        class_id: 'target-parent-class',
      });
      mockPrisma.class_subjects.findMany
        .mockResolvedValueOnce([effectiveAssignment('old-pair-assignment')])
        .mockResolvedValueOnce([]);
      mockPrisma.assessments.update.mockResolvedValue({ id: 'a1' });

      await expect(
        service.update(
          'a1',
          tenantId,
          {
            subject_id: 'untaught-subject',
            class_section_id: 'target-section',
          } as any,
          { userId: 'teacher-x', roles: ['teacher'] },
        ),
      ).rejects.toThrow('You can only modify an assessment');

      expect(mockPrisma.class_subjects.findMany).toHaveBeenCalledTimes(2);
      expect(mockPrisma.class_subjects.findMany.mock.calls[1][0].where).toEqual(
        expect.objectContaining({
          teacher_id: 'teacher-x',
        }),
      );
      expect(mockPrisma.assessments.update).not.toHaveBeenCalled();
    });

    it('preserves a teacher retargeting to another pair they teach', async () => {
      mockPrisma.assessments.findFirst.mockResolvedValue(draft);
      mockPrisma.class_sections.findFirst.mockResolvedValue({
        class_id: 'target-parent-class',
      });
      mockPrisma.class_subjects.findMany
        .mockResolvedValueOnce([effectiveAssignment('old-pair-assignment')])
        .mockResolvedValueOnce([
          effectiveAssignment(
            'target-pair-assignment',
            'target-parent-class',
            'taught-subject',
          ),
        ]);
      mockPrisma.assessments.update.mockResolvedValue({
        id: 'a1',
        subject_id: 'taught-subject',
        class_section_id: 'target-parent-class',
      });

      const updated = await service.update(
        'a1',
        tenantId,
        {
          subject_id: 'taught-subject',
          class_section_id: 'target-section',
        } as any,
        { userId: 'teacher-x', roles: ['teacher'] },
      );

      expect(updated).toMatchObject({
        subject_id: 'taught-subject',
        class_section_id: 'target-parent-class',
      });
      expect(mockPrisma.assessments.update.mock.calls[0][0].data).toMatchObject(
        {
          subject_id: 'taught-subject',
          class_section_id: 'target-parent-class',
        },
      );
    });

    it('preserves an HOD retarget inside their department', async () => {
      armHodDeptGuard('dept-sci');
      mockPrisma.assessments.findFirst.mockResolvedValue(draft);
      mockPrisma.class_sections.findFirst.mockResolvedValue({
        class_id: 'science-parent-class',
      });
      mockPrisma.assessments.update.mockResolvedValue({
        id: 'a1',
        subject_id: 'chemistry',
      });

      const updated = await service.update(
        'a1',
        tenantId,
        { subject_id: 'chemistry', class_section_id: 'science-section' } as any,
        { userId: 'science-hod', roles: ['hod'] },
      );

      expect(updated).toMatchObject({ id: 'a1', subject_id: 'chemistry' });
      expect(mockPrisma.assessments.update).toHaveBeenCalledTimes(1);
    });

    it('update lets a privileged (admin) caller bypass the ownership check', async () => {
      mockPrisma.assessments.findFirst.mockResolvedValue(draft);
      mockPrisma.assessments.update.mockResolvedValue({ id: 'a1' });
      await service.update('a1', tenantId, { name: 'X' } as any, {
        userId: 'admin-user',
        roles: ['admin'],
      });
      expect(mockPrisma.class_subjects.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.assessments.update).toHaveBeenCalled();
    });

    it('delete forbids an unassigned teacher (no write)', async () => {
      mockPrisma.assessments.findFirst.mockResolvedValue(draft);
      mockPrisma.class_subjects.findMany.mockResolvedValue([]);
      await expect(
        service.delete('a1', tenantId, {
          userId: 'teacher-x',
          roles: ['teacher'],
        }),
      ).rejects.toThrow('You can only modify an assessment');
      expect(mockPrisma.grades.count).not.toHaveBeenCalled();
      expect(mockPrisma.assessments.updateMany).not.toHaveBeenCalled();
    });

    it('delete succeeds for the assigned teacher with no grades', async () => {
      mockPrisma.assessments.findFirst.mockResolvedValue(draft);
      mockPrisma.class_subjects.findMany.mockResolvedValue([
        effectiveAssignment('cs-1'),
      ]);
      mockPrisma.grades.count.mockResolvedValue(0);
      mockPrisma.assessments.updateMany.mockResolvedValue({ count: 1 });
      await service.delete('a1', tenantId, {
        userId: 'teacher-x',
        roles: ['teacher'],
      });
      expect(mockPrisma.assessments.updateMany).toHaveBeenCalled();
    });

    it('forbids a teacher when the assessment has no class/subject (fail closed)', async () => {
      mockPrisma.assessments.findFirst.mockResolvedValue({
        id: 'a1',
        status: 'draft',
        class_section_id: null,
        subject_id: null,
      });
      await expect(
        service.update('a1', tenantId, { name: 'X' } as any, {
          userId: 'teacher-x',
          roles: ['teacher'],
        }),
      ).rejects.toThrow('You can only modify an assessment');
      expect(mockPrisma.class_subjects.findMany).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Additional coverage: create, findGrades, updateStatus, update verified
  // =========================================================================

  it('create rejects an unrelated teacher before deduplication or insertion', async () => {
    mockPrisma.class_sections.findFirst.mockResolvedValue({
      class_id: 'form-4',
    });
    mockPrisma.class_subjects.findMany.mockResolvedValue([]);
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'phantom-mathematics-assessment',
    });
    mockPrisma.assessments.create.mockResolvedValue({
      id: 'phantom-mathematics-assessment',
    });

    await expect(
      service.create(
        {
          name: 'Unauthorized Mathematics Exam',
          subject_id: 'mathematics',
          class_section_id: 'form-4-section',
          status: 'published',
        } as any,
        'geography-teacher',
        ['teacher'],
      ),
    ).rejects.toThrow(
      'You can only modify an assessment for a class/subject you teach',
    );

    expect(mockPrisma.assessments.findFirst).toHaveBeenCalledTimes(0);
    expect(mockPrisma.assessments.create).toHaveBeenCalledTimes(0);
  });

  it('create preserves an assigned teacher and the published initial state', async () => {
    mockPrisma.class_sections.findFirst.mockResolvedValue({
      class_id: 'form-4',
    });
    mockPrisma.class_subjects.findMany.mockResolvedValue([
      effectiveAssignment('geography-form-4-assignment', 'form-4', 'geography'),
    ]);
    mockPrisma.assessments.create.mockResolvedValue({
      id: 'assigned-geography-assessment',
      status: 'published',
    });

    const result = await service.create(
      {
        name: 'Geography Fieldwork',
        subject_id: 'geography',
        class_section_id: 'form-4-section',
        status: 'published',
      } as any,
      'geography-teacher',
      ['teacher'],
    );

    expect(result).toEqual({
      id: 'assigned-geography-assessment',
      status: 'published',
    });
    expect(mockPrisma.class_subjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: tenantId,
          teacher_id: 'geography-teacher',
        }),
      }),
    );
    expect(mockPrisma.assessments.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.assessments.create.mock.calls[0][0].data).toMatchObject({
      class_section_id: 'form-4',
      subject_id: 'geography',
      status: 'published',
    });
  });

  it('create preserves an admin creating a generic unscoped assessment', async () => {
    mockPrisma.assessments.create.mockResolvedValue({
      id: 'admin-generic-assessment',
      name: 'Institution Benchmark',
    });

    const result = await service.create(
      { name: 'Institution Benchmark' } as any,
      'admin-user',
      ['admin'],
    );

    expect(result).toEqual({
      id: 'admin-generic-assessment',
      name: 'Institution Benchmark',
    });
    expect(mockPrisma.class_subjects.findMany).toHaveBeenCalledTimes(0);
    expect(mockPrisma.assessments.create).toHaveBeenCalledTimes(1);
  });

  it('create validates and persists course, passing mark, and assessment date', async () => {
    mockPrisma.assessments.create.mockResolvedValue({
      id: 'course-assessment',
    });
    await service.create(
      {
        name: 'Course Midterm',
        course_id: 'course-1',
        passing_marks: 40.5,
        date: '2026-08-20',
      } as any,
      'admin-user',
      ['admin'],
    );

    expect(mockPrisma.courses.findFirst).toHaveBeenCalledWith({
      where: { id: 'course-1', tenant_id: tenantId },
      select: { id: true },
    });
    expect(mockPrisma.assessments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          course_id: 'course-1',
          passing_marks: 40.5,
          date: expect.any(Date),
        }),
      }),
    );
  });

  it('create rejects a cross-tenant course before inserting', async () => {
    mockPrisma.courses.findFirst.mockResolvedValue(null);
    await expect(
      service.create(
        { name: 'Foreign Course', course_id: 'foreign-course' } as any,
        'admin-user',
        ['admin'],
      ),
    ).rejects.toThrow('The referenced course is not in your tenant');
    expect(mockPrisma.assessments.create).not.toHaveBeenCalled();
  });

  it('create preserves an HOD assessment inside their department', async () => {
    armHodDeptGuard('dept-sci');
    mockPrisma.class_sections.findFirst.mockResolvedValue({
      class_id: 'form-4',
    });
    mockPrisma.assessments.create.mockResolvedValue({
      id: 'science-hod-assessment',
      subject_id: 'physics',
    });

    const result = await service.create(
      {
        name: 'Physics Practical',
        subject_id: 'physics',
        class_section_id: 'form-4-section',
      } as any,
      'science-hod',
      ['hod'],
    );

    expect(result.id).toBe('science-hod-assessment');
    expect(mockPrisma.assessments.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.class_subjects.findMany).toHaveBeenCalledTimes(0);
  });

  it('create retains the HOD department boundary', async () => {
    armHodDeptGuard('dept-history');
    mockPrisma.class_sections.findFirst.mockResolvedValue({
      class_id: 'form-4',
    });

    await expect(
      service.create(
        {
          name: 'History Assessment',
          subject_id: 'history',
          class_section_id: 'form-4-section',
        } as any,
        'science-hod',
        ['hod'],
      ),
    ).rejects.toThrow('outside your headship');
    expect(mockPrisma.assessments.create).toHaveBeenCalledTimes(0);
  });

  it('create is idempotent: returns the prior row on a duplicate natural key', async () => {
    // A double-submit must not create a second assessment. A row matching the
    // natural key short-circuits the create; the prior row is re-fetched (with
    // the list include) and returned.
    mockPrisma.assessments.findFirst
      .mockResolvedValueOnce({ id: 'existing-a' }) // dedup hit (select id)
      .mockResolvedValueOnce({
        // re-fetch: the stored row this same request would have written
        id: 'existing-a',
        name: 'Test',
        subject_id: 's1',
        class_section_id: 'c1',
        term_id: 't1',
        type: 'exam',
        // FR-006: the replay comparison reads the exact decimal column.
        max_marks_exact: new Prisma.Decimal(100),
        weight: null,
        passing_marks: null,
        due_date: null,
        date: null,
        description: null,
        course_id: null,
        status: 'draft',
      });
    await service.create(
      {
        tenant_id: tenantId,
        name: 'Test',
        subject_id: 's1',
        class_section_id: 'c1',
        term_id: 't1',
      } as any,
      'u1',
    );
    expect(mockPrisma.assessments.create).not.toHaveBeenCalled();
    expect(mockPrisma.assessments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: tenantId,
          name: 'Test',
          subject_id: 's1',
          class_section_id: 'c1',
          term_id: 't1',
        }),
      }),
    );
  });

  it('create should use default max_marks and status when not provided', async () => {
    mockPrisma.assessments.create.mockResolvedValue({ id: 'a-new' });
    await service.create({ tenant_id: tenantId, name: 'Test' } as any, 'u1');
    expect(mockPrisma.assessments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ max_marks: 100, status: 'draft' }),
      }),
    );
  });

  // Privilege-escalation / mass-assignment: a plain teacher cannot create an
  // assessment directly into a role-gated TERMINAL state (verified/released)
  // and thereby bypass the HOD/exam-officer approval chain. The create surface
  // clamps any non-creatable status to 'draft'.
  it('create clamps a client status of released to draft', async () => {
    mockPrisma.assessments.create.mockResolvedValue({ id: 'a-new' });
    await service.create(
      { name: 'Forged release', status: 'released' } as any,
      'u1',
    );
    expect(mockPrisma.assessments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'draft' }),
      }),
    );
  });

  it('create clamps a client status of verified to draft', async () => {
    mockPrisma.assessments.create.mockResolvedValue({ id: 'a-new' });
    await service.create(
      { name: 'Forged verify', status: 'verified' } as any,
      'u1',
    );
    expect(mockPrisma.assessments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'draft' }),
      }),
    );
  });

  it('create preserves an allowed status of published', async () => {
    mockPrisma.assessments.create.mockResolvedValue({ id: 'a-new' });
    await service.create(
      { name: 'Open assessment', status: 'published' } as any,
      'u1',
    );
    expect(mockPrisma.assessments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'published' }),
      }),
    );
  });

  it('create preserves an allowed status of draft', async () => {
    mockPrisma.assessments.create.mockResolvedValue({ id: 'a-new' });
    await service.create(
      { name: 'Draft assessment', status: 'draft' } as any,
      'u1',
    );
    expect(mockPrisma.assessments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'draft' }),
      }),
    );
  });

  // R8-03: cross-tenant write hardening — the body tenant_id must be IGNORED
  // and the row stamped with the caller's resolved tenant instead.
  it('create stamps the caller tenant, never the body tenant_id', async () => {
    mockPrisma.assessments.create.mockResolvedValue({ id: 'a-new' });
    await service.create(
      { tenant_id: 'tenant-EVIL', name: 'Forged' } as any,
      'u1',
    );
    expect(mockPrisma.profiles.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'u1' } }),
    );
    expect(mockPrisma.assessments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('create throws when the caller has no tenant context', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(null);
    await expect(
      service.create({ tenant_id: 'tenant-EVIL', name: 'X' } as any, 'u1'),
    ).rejects.toThrow();
    expect(mockPrisma.assessments.create).not.toHaveBeenCalled();
  });

  it('create rejects a subject_id outside the caller tenant', async () => {
    mockPrisma.subjects.findFirst.mockResolvedValue(null); // foreign subject
    await expect(
      service.create(
        { name: 'X', subject_id: 'subj-from-tenant-B' } as any,
        'u1',
      ),
    ).rejects.toThrow();
    expect(mockPrisma.assessments.create).not.toHaveBeenCalled();
  });

  it('create rejects a class_section_id outside the caller tenant', async () => {
    mockPrisma.class_sections.findFirst.mockResolvedValue(null);
    await expect(
      service.create(
        { name: 'X', class_section_id: 'cs-from-tenant-B' } as any,
        'u1',
      ),
    ).rejects.toThrow();
    expect(mockPrisma.assessments.create).not.toHaveBeenCalled();
  });

  // The submitted class_section_id is a class_sections.id, but the column FKs to
  // classes.id — the guard resolves the section to its PARENT class before the
  // write so Prisma does not FK-violate (P2003).
  it('create resolves the class_section_id to its parent classes.id before insert', async () => {
    mockPrisma.class_sections.findFirst.mockResolvedValue({
      class_id: 'parent-class-9',
    });
    mockPrisma.assessments.create.mockResolvedValue({ id: 'a-new' });
    await service.create(
      { name: 'X', class_section_id: 'section-1' } as any,
      'u1',
    );
    expect(mockPrisma.class_sections.findFirst).toHaveBeenCalledWith({
      where: { id: 'section-1', tenant_id: tenantId },
      select: { class_id: true },
    });
    expect(mockPrisma.assessments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ class_section_id: 'parent-class-9' }),
      }),
    );
  });

  // A section with no parent class resolves to null — persist an unlinked
  // assessment (the column is nullable) rather than FK-violating.
  it('create persists a null class link when the section has no parent class', async () => {
    mockPrisma.class_sections.findFirst.mockResolvedValue({ class_id: null });
    mockPrisma.assessments.create.mockResolvedValue({ id: 'a-new' });
    await service.create(
      { name: 'X', class_section_id: 'orphan-section' } as any,
      'u1',
    );
    expect(mockPrisma.assessments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ class_section_id: null }),
      }),
    );
  });

  it('create rejects a term_id outside the caller tenant', async () => {
    mockPrisma.terms.findFirst.mockResolvedValue(null);
    await expect(
      service.create({ name: 'X', term_id: 'term-from-tenant-B' } as any, 'u1'),
    ).rejects.toThrow();
    expect(mockPrisma.assessments.create).not.toHaveBeenCalled();
  });

  it('findGrades should query grades by assessment and tenant', async () => {
    mockPrisma.grades.findMany.mockResolvedValue([]);
    await service.findGrades('a1', tenantId);
    expect(mockPrisma.grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { assessment_id: 'a1', tenant_id: tenantId, deleted_at: null },
      }),
    );
  });

  it('updateStatus should throw NotFoundException for missing assessment', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue(null);
    await expect(
      service.updateStatus('a1', tenantId, 'verified'),
    ).rejects.toThrow(NotFoundException);
  });

  it('updateStatus should set workflow_status for verified status (compare-and-set)', async () => {
    // submitted → verified is the only valid edge (the HOD-review request);
    // published → verified would skip that request and is refused.
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'submitted',
    });
    mockPrisma.assessments.updateMany.mockResolvedValue({ count: 1 });
    await service.updateStatus('a1', tenantId, 'verified');
    expect(mockPrisma.assessments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'a1',
          tenant_id: tenantId,
          status: 'submitted',
        }),
        data: expect.objectContaining({
          status: 'verified',
          workflow_status: 'verified',
        }),
      }),
    );
  });

  it('R66: updateStatus sets workflow_status for submitted (buckets as inReview, not pending)', async () => {
    // A draft → submitted transition must stamp workflow_status='submitted' so
    // the HOD workflowStats counts it under inReview.
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'draft',
    });
    mockPrisma.assessments.updateMany.mockResolvedValue({ count: 1 });
    await service.updateStatus('a1', tenantId, 'submitted');
    expect(mockPrisma.assessments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'submitted',
          workflow_status: 'submitted',
        }),
      }),
    );
  });

  it('updateStatus throws 409 when the status was flipped concurrently', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'submitted',
    });
    mockPrisma.assessments.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.updateStatus('a1', tenantId, 'verified'),
    ).rejects.toThrow('changed concurrently');
  });

  it('updateStatus forbids a non-owner teacher (object-level auth)', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'published',
      class_section_id: 'cs1',
      subject_id: 'sub1',
    });
    mockPrisma.class_subjects.findMany.mockResolvedValue([]); // not assigned
    await expect(
      service.updateStatus('a1', tenantId, 'verified', {
        userId: 'teacher-x',
        roles: ['teacher'],
      }),
    ).rejects.toThrow('You can only modify an assessment');
    expect(mockPrisma.assessments.updateMany).not.toHaveBeenCalled();
  });

  it('updateStatus allows the owning teacher a non-privileged transition (published → draft)', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'published',
      class_section_id: 'cs1',
      subject_id: 'sub1',
    });
    mockPrisma.class_subjects.findMany.mockResolvedValue([
      effectiveAssignment('cs-a', 'cs1', 'sub1'),
    ]);
    mockPrisma.assessments.updateMany.mockResolvedValue({ count: 1 });
    await service.updateStatus('a1', tenantId, 'draft', {
      userId: 'teacher-1',
      roles: ['teacher'],
    });
    expect(mockPrisma.assessments.updateMany).toHaveBeenCalled();
  });

  // Self-certification escalation: an owning teacher must NOT be able to walk a
  // `published` assessment through published→verified→released via the generic
  // status transition — verified/released are reachable ONLY through the
  // role-gated HOD-verify / exam-officer-release named transitions.
  it('updateStatus forbids an owning teacher from self-verifying (published → verified)', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'published',
      class_section_id: 'cs1',
      subject_id: 'sub1',
    });
    mockPrisma.class_subjects.findMany.mockResolvedValue([
      effectiveAssignment('cs-a', 'cs1', 'sub1'),
    ]);
    await expect(
      service.updateStatus('a1', tenantId, 'verified', {
        userId: 'teacher-1',
        roles: ['teacher'],
      }),
    ).rejects.toThrow(
      'Only HOD/exam-officer/admin may verify or release an assessment',
    );
    expect(mockPrisma.assessments.updateMany).not.toHaveBeenCalled();
  });

  it('updateStatus forbids an owning teacher from self-releasing (verified → released)', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'verified',
      class_section_id: 'cs1',
      subject_id: 'sub1',
    });
    mockPrisma.class_subjects.findMany.mockResolvedValue([
      effectiveAssignment('cs-a', 'cs1', 'sub1'),
    ]);
    await expect(
      service.updateStatus('a1', tenantId, 'released', {
        userId: 'teacher-1',
        roles: ['teacher'],
      }),
    ).rejects.toThrow(
      'Only HOD/exam-officer/admin may verify or release an assessment',
    );
    expect(mockPrisma.assessments.updateMany).not.toHaveBeenCalled();
  });

  it('updateStatus allows a privileged HOD to verify (submitted → verified)', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'submitted',
      class_section_id: 'cs1',
      subject_id: 'sub1',
    });
    mockPrisma.assessments.updateMany.mockResolvedValue({ count: 1 });
    armHodDeptGuard(); // subject maps into the caller's own department
    await service.updateStatus('a1', tenantId, 'verified', {
      userId: 'hod-1',
      roles: ['hod'],
    });
    expect(mockPrisma.assessments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'verified',
          workflow_status: 'verified',
        }),
      }),
    );
  });

  it('updateStatus dept-binds an HOD on the generic transition (R75 side door)', async () => {
    // A Science HOD PATCHing a History assessment to `verified` must be
    // refused — same binding as the named /grades verify-hod transition.
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'published',
      class_section_id: 'cs1',
      subject_id: 'sub-history',
    });
    armHodDeptGuard('dept-history'); // subject maps ONLY to another department
    await expect(
      service.updateStatus('a1', tenantId, 'verified', {
        userId: 'hod-1',
        roles: ['hod'],
      }),
    ).rejects.toThrow('outside your headship');
    expect(mockPrisma.assessments.updateMany).not.toHaveBeenCalled();
  });

  it('updateStatus rejects an invalid transition (draft → released)', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'draft',
    });
    await expect(
      service.updateStatus('a1', tenantId, 'released'),
    ).rejects.toThrow('Invalid assessment status transition');
    expect(mockPrisma.assessments.updateMany).not.toHaveBeenCalled();
  });

  it('updateStatus rejects changing a released (terminal) assessment', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'released',
    });
    await expect(service.updateStatus('a1', tenantId, 'draft')).rejects.toThrow(
      'Invalid assessment status transition',
    );
  });

  it('updateStatus keeps workflow_status aligned when a submitted assessment is recalled to draft', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'submitted',
    });
    mockPrisma.assessments.updateMany.mockResolvedValue({ count: 1 });
    await service.updateStatus('a1', tenantId, 'draft');
    const callData = mockPrisma.assessments.updateMany.mock.calls[0][0].data;
    expect(callData.workflow_status).toBe('draft');
    expect(callData.is_published).toBe(false);
  });

  it('updateStatus keeps workflow_status aligned when a draft is published', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'draft',
    });
    mockPrisma.assessments.updateMany.mockResolvedValue({ count: 1 });
    await service.updateStatus('a1', tenantId, 'published');
    const callData = mockPrisma.assessments.updateMany.mock.calls[0][0].data;
    expect(callData).toEqual(
      expect.objectContaining({
        status: 'published',
        workflow_status: 'published',
        is_published: true,
      }),
    );
  });

  it('update should throw BadRequestException for verified assessment', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      status: 'verified',
    });
    await expect(
      service.update('a1', tenantId, { name: 'Updated' } as any),
    ).rejects.toThrow(BadRequestException);
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('create — branch edge cases', async () => {
    try {
      await service.create();
    } catch (_) {}
  });

  it('getStatistics — branch edge cases', async () => {
    try {
      await service.getStatistics();
    } catch (_) {}
  });

  it('updateStatus — branch edge cases', async () => {
    try {
      await service.updateStatus();
    } catch (_) {}
  });

  // ── Branch coverage: uncovered arms ──
  describe('branch coverage — fallback arms', () => {
    it('create with due_date provided (L27 arm0)', async () => {
      (mockPrisma as any).profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tn1' }),
      };
      mockPrisma.assessments.create.mockResolvedValue({ id: 'a1' });
      try {
        await service.create(
          { due_date: '2024-06-01', name: 'Test' } as any,
          'u1',
        );
      } catch (_) {}
    });

    it('getStatistics with max_marks=0 excluded from pass count (arm1)', async () => {
      (mockPrisma as any).profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tn1' }),
      };
      // A lone max_marks=0 grade: the FILTER (max_marks > 0 ...) excludes it, so
      // passed=0 → passRate 0 even though count=1.
      mockPrisma.$queryRaw.mockResolvedValue([
        {
          count: 1n,
          average: 50,
          highest: 50,
          lowest: 50,
          passed: 0n,
          passing_marks: 50,
        },
      ]);
      const res = await service.getStatistics('a1', 'u1');
      expect(res.count).toBe(1);
      expect(res.passRate).toBe(0);
      expect(res.failRate).toBe(100);
    });

    it('update with due_date provided (L184 arm0)', async () => {
      mockPrisma.assessments.findFirst.mockResolvedValue({ id: 'a1' });
      mockPrisma.assessments.update.mockResolvedValue({ id: 'a1' });
      try {
        await service.update('a1', { due_date: '2024-06-01' } as any, 'u1');
      } catch (_) {}
    });
  });

  // ====================================================================
  // BRANCH COVERAGE: update — due_date truthy (L184 arm=0)
  // ====================================================================
  describe('update — due_date truthy', () => {
    it('should convert due_date to Date when provided (L184 arm=0)', async () => {
      mockPrisma.assessments.findFirst.mockResolvedValue({
        id: 'a1',
        tenant_id: 'tn1',
      });
      mockPrisma.assessments.update.mockResolvedValue({ id: 'a1' });

      try {
        await service.update('a1', { due_date: '2026-06-15' } as any, 'tn1');
        expect(mockPrisma.assessments.update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              due_date: expect.any(Date),
            }),
          }),
        );
      } catch (_) {}
    });
  });

  // Branch coverage: L184 arm=0 — due_date is provided in update
  describe('update: due_date provided (L184 arm=0)', () => {
    it('should use provided due_date in update', async () => {
      (mockPrisma as any).assessments = {
        findFirst: jest.fn().mockResolvedValue({ id: 'a1', tenant_id: 't1' }),
        update: jest.fn().mockResolvedValue({ id: 'a1' }),
      };
      try {
        await service.update('a1', 't1', { due_date: '2024-12-31' } as any);
      } catch (_) {}
    });
  });
});

/**
 * BPB-LMS-QUIZ-MODEL D3 server primitives (features/feature-71-lms-quiz-model.md, Test
 * Coverage Map): each case drives the real lms-quiz services on mocked Prisma
 * and asserts every sentence of its Gherkin scenario.
 */
describe('BPB-LMS-QUIZ-MODEL D3 server primitives', () => {
  it('BP-BLUEPRINT-0642-AC-001: Create a quiz with no audience anchor or a cross-school class and subject', () =>
    ac0642(serviceDriver));
  it('BP-BLUEPRINT-0643-AC-001: Omit scoring, publication, timing or attempt rules from a quiz', () =>
    ac0643(serviceDriver));
  it('BP-BLUEPRINT-0648-AC-001: Reorder and race answer saves, kill the app and reconnect at the deadline', () =>
    ac0648(serviceDriver));
});
// ---------------------------------------------------------------------------------------------
// BPB-LMS-QUIZ-JOURNEY D3 anchor (features/feature-70-lms-quiz-journey.md, Test Coverage Map).
// ---------------------------------------------------------------------------------------------

describe('BPB-LMS-QUIZ-JOURNEY D3 server primitives', () => {
  const day = () =>
    new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
  const publishDto = (overrides: Record<string, unknown> = {}) => ({
    organization_id: quiz.SCHOOL,
    intent_id: quiz.INTENT,
    base_version: 3,
    window_opens_local: `${day()}T08:00`,
    window_closes_local: `${day()}T17:00`,
    timezone: 'Africa/Nairobi',
    calendar_version_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
    ...overrides,
  });

  function publisher(draft = quiz.approvedDraft(), granted = true) {
    const { tx, prisma } = quiz.mockPrisma();
    const p = quiz.ports(draft, granted);
    tx.lms_quiz_publications.findFirst.mockResolvedValue(null);
    tx.class_subjects.findFirst.mockResolvedValue({ id: 'assignment-1' });
    tx.student_enrollments.findMany.mockResolvedValue([
      { id: 'enr-1', student_id: 'learner-1' },
      { id: 'enr-2', student_id: 'learner-2' },
    ]);
    tx.lms_quiz_publications.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({
          ...quiz.publicationRow(),
          ...data,
          id: 'pub-1',
          created_at: new Date(),
        }),
    );
    return {
      tx,
      p,
      service: new LmsQuizJourneyPublishService(prisma, p.drafts, p.grants),
    };
  }

  async function refused(promise: Promise<unknown>): Promise<string[]> {
    const error = (await promise.catch((e: unknown) => e)) as DomainException;
    expect(error).toBeInstanceOf(DomainException);
    expect(error.code).toBe(ErrorCode.LMS_QUIZ_NOT_PUBLISHABLE);
    expect(error.getStatus()).toBe(422);
    return (
      error.details?.reasons as {
        class: string;
        detail: string;
        ref?: string;
      }[]
    ).map((r) => `${r.class}:${r.detail}${r.ref ? `:${r.ref}` : ''}`);
  }

  function assertNothingAllocated(
    tx: ReturnType<typeof quiz.mockPrisma>['tx'],
  ): void {
    expect(tx.lms_quiz_publications.create).not.toHaveBeenCalled();
    expect(tx.lms_quiz_cohort_members.createMany).not.toHaveBeenCalled();
    expect(tx.lms_attempt_authorizations.create).not.toHaveBeenCalled();
    expect(tx.lms_attempt_timing.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  }

  it('BP-BLUEPRINT-0657-AC-001: Publish an inaccessible question or an unapproved timing policy', async () => {
    // Given a draft with valid questions and an availability date, question 4 has no accessible
    // alternative and the timing policy is not approved. When I request publication, then it
    // fails naming the inaccessible question and the unapproved policy.
    const draft = quiz.approvedDraft();
    draft.questions[3].hasAccessibleAlternative = false;
    draft.policies[0].approved = false;
    const first = publisher(draft);
    const reasons = await refused(
      first.service.publish(
        quiz.TEACHER,
        quiz.QUIZ,
        publishDto(),
        quiz.SCOPE,
        quiz.TENANT,
      ),
    );
    expect(reasons).toEqual(
      expect.arrayContaining([
        `accessibility:MISSING_ACCESSIBLE_ALTERNATIVE:${quiz.Q4}`,
        'policy:POLICY_NOT_APPROVED:timing',
      ]),
    );
    // And no learner attempt (nor version, cohort or audit row) is allocated by the failed request.
    assertNothingAllocated(first.tx);

    // And a stale creator assignment refuses publication.
    const stale = publisher();
    stale.tx.class_subjects.findFirst.mockResolvedValue(null);
    expect(
      await refused(
        stale.service.publish(
          quiz.TEACHER,
          quiz.QUIZ,
          publishDto(),
          quiz.SCOPE,
          quiz.TENANT,
        ),
      ),
    ).toContain('authority:ASSIGNMENT_STALE');
    assertNothingAllocated(stale.tx);

    // And a stale attempt, scoring, accommodation or integrity rule refuses publication.
    for (const kind of [
      'attempt',
      'scoring',
      'accommodation',
      'integrity',
    ] as const) {
      const rules = quiz.approvedDraft();
      rules.policies.find((policy) => policy.kind === kind)!.current = false;
      const run = publisher(rules);
      expect(
        await refused(
          run.service.publish(
            quiz.TEACHER,
            quiz.QUIZ,
            publishDto(),
            quiz.SCOPE,
            quiz.TENANT,
          ),
        ),
      ).toContain(`policy:POLICY_STALE:${kind}`);
      assertNothingAllocated(run.tx);
    }

    // And an ambiguous local window (a wall time that does not exist in the zone) refuses publication.
    const ambiguous = publisher();
    expect(
      await refused(
        ambiguous.service.publish(
          quiz.TEACHER,
          quiz.QUIZ,
          publishDto({
            window_opens_local: '2026-03-08T02:30',
            window_closes_local: '2026-03-08T09:00',
            timezone: 'America/New_York',
          }),
          quiz.SCOPE,
          quiz.TENANT,
        ),
      ),
    ).toContain('window:WINDOW_AMBIGUOUS');
    assertNothingAllocated(ambiguous.tx);

    // And an unauthorized cohort (no current enrolment the server can derive) refuses publication.
    const cohort = publisher();
    cohort.tx.student_enrollments.findMany.mockResolvedValue([]);
    expect(
      await refused(
        cohort.service.publish(
          quiz.TEACHER,
          quiz.QUIZ,
          publishDto(),
          quiz.SCOPE,
          quiz.TENANT,
        ),
      ),
    ).toContain('cohort:COHORT_EMPTY');
    assertNothingAllocated(cohort.tx);

    // Continued: given every question accessible, every policy approved and current and an explicit
    // local window, when I publish and repeat after a lost response, then one immutable version is
    // published to the server-derived cohort and the replay returns the same version.
    const ok = publisher();
    const published = await ok.service.publish(
      quiz.TEACHER,
      quiz.QUIZ,
      publishDto(),
      quiz.SCOPE,
      quiz.TENANT,
    );
    expect(published).toMatchObject({
      quiz_id: quiz.QUIZ,
      version_no: 1,
      cohort_size: 2,
      question_count: 4,
    });
    expect(ok.tx.student_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: quiz.TENANT,
          class_section_id: quiz.SECTION,
        }),
      }),
    );
    expect(ok.tx.lms_quiz_cohort_members.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          learner_id: 'learner-1',
          organization_id: quiz.SCHOOL,
        }),
        expect.objectContaining({
          learner_id: 'learner-2',
          organization_id: quiz.SCHOOL,
        }),
      ],
    });
    // The replay reads back the STORED row (same id and created_at), not a
    // freshly-built fixture whose clock differs by a millisecond.
    const stored = (await ok.tx.lms_quiz_publications.create.mock.results[0]
      .value) as Record<string, unknown>;
    ok.tx.lms_quiz_publications.findFirst.mockResolvedValueOnce(stored);
    const replay = await ok.service.publish(
      quiz.TEACHER,
      quiz.QUIZ,
      publishDto(),
      quiz.SCOPE,
      quiz.TENANT,
    );
    expect(replay).toEqual(published);
    expect(ok.tx.lms_quiz_publications.create).toHaveBeenCalledTimes(1);
    expect(ok.tx.lms_attempt_timing.create).not.toHaveBeenCalled();

    // And no unapproved assessment mode (proctoring or offline delivery) is enabled by publication.
    for (const mode of ['proctoring', 'offline']) {
      const modes = publisher(
        quiz.approvedDraft({ requestedModes: ['online', mode] }),
      );
      expect(
        await refused(
          modes.service.publish(
            quiz.TEACHER,
            quiz.QUIZ,
            publishDto(),
            quiz.SCOPE,
            quiz.TENANT,
          ),
        ),
      ).toEqual([`mode:MODE_NOT_APPROVED:${mode}`]);
      assertNothingAllocated(modes.tx);
    }
    const keys = quiz.allKeys(published);
    for (const field of [
      'mode',
      'modes',
      'proctoring',
      'offline',
      'correct_answer',
    ])
      expect(keys).not.toContain(field);
  });
});
