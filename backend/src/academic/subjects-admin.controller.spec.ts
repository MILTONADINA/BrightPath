import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { SubjectsAdminController } from './subjects-admin.controller';
import { SubjectDefinitionsService } from './subject-definitions.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

/**
 * The guard counts through raw SQL, not Prisma delegates: six of the fourteen
 * live cascade children have no model in schema.prisma at all (42 migrations
 * are unapplied), so a delegate-based count can only ever see the desired
 * schema while the cascade follows the live one.
 *
 * This list is an INDEPENDENT second copy, never imported from the helper, so
 * dropping a table from the helper's list fails these tests instead of quietly
 * shrinking what they check.
 */
const MUST_COUNT_TABLES = [
  // ON DELETE CASCADE in supabase/migrations/20260117000000_baseline.sql
  'class_subject_teachers',
  'class_subjects',
  'course_materials',
  'discussion_forums',
  'exam_timetable_entries',
  'grades',
  'lms_assignments',
  'online_quizzes',
  'practical_assessments',
  'staff_class_assignments',
  'staff_subject_assignments',
  'subject_assignments',
  'term_grade_summaries',
  'timetable_entries',
  // SET NULL, counted anyway — see the helper docblock
  'assessments',
];

/** Cascade a second level into work students submitted. */
const SECOND_LEVEL_ERASURE = [
  'lms_assignments', // -> assignment_submissions
  'online_quizzes', // -> quiz_attempts, quiz_questions
  'practical_assessments', // -> practical_assessment_scores
  'discussion_forums', // -> forum_topics, forum_posts
];

/** Flatten a Prisma.sql template (or a plain string) to its literal text. */
const sqlTextOf = (arg: unknown): string => {
  const q = arg as { strings?: string[]; sql?: string };
  return Array.isArray(q?.strings)
    ? q.strings.join(' ? ')
    : String(q?.sql ?? arg);
};
const sqlValuesOf = (arg: unknown): unknown[] =>
  ((arg as { values?: unknown[] })?.values ?? []) as unknown[];

describe('SubjectsAdminController', () => {
  let controller: SubjectsAdminController;

  const mockPrisma = {
    subjects: {
      create: jest.fn().mockResolvedValue({
        id: 's2',
        name: 'Science',
        code: 'SCI1',
        organization_id: 'school-a',
        status: 'active',
        version: 1,
        curriculum_version: null,
        description: null,
        category: null,
        prior_version_id: null,
        created_at: new Date(0),
      }),
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'school-a' }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  const req = {
    user: { sub: 'u1', tenant_id: 't1' },
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as any;

  /** Rows the FOR UPDATE lock returns, and the dependent-count result. */
  let lockRows: Array<{ id: string }>;
  let countRows: unknown;
  /** Literal SQL of the dependent-count query, captured per test. */
  let countSql: string;
  let countValues: unknown[];

  const isLock = (sql: string) => sql.includes('FOR UPDATE');

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubjectsAdminController],
      providers: [
        { provide: PrismaService, useValue: mockPrisma },
        SubjectDefinitionsService,
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SubjectsAdminController>(SubjectsAdminController);
    jest.clearAllMocks();
    // FR-001: PATCH/DELETE first confirm the subject is school-assigned. The
    // probe selects exactly { needs_school_assignment, organization_id }; the
    // create path's intent lookup selects the whole SUBJECT_SELECT, so only the
    // probe gets the assigned row.
    mockPrisma.subjects.findFirst.mockImplementation((args: any) =>
      Promise.resolve(
        args?.select &&
          Object.keys(args.select).length === 2 &&
          'organization_id' in args.select
          ? { needs_school_assignment: false, organization_id: 'school-a' }
          : null,
      ),
    );

    // Defaults: subject exists, is tenant-owned, and is unreferenced.
    lockRows = [{ id: 's1' }];
    countRows = [{ total: BigInt(0) }];
    countSql = '';
    countValues = [];

    mockPrisma.$transaction.mockImplementation(
      (fn: (tx: typeof mockPrisma) => unknown) => fn(mockPrisma),
    );
    mockPrisma.$queryRaw.mockImplementation((q: unknown) => {
      const sql = sqlTextOf(q);
      if (isLock(sql)) return Promise.resolve(lockRows);
      countSql = sql;
      countValues = sqlValuesOf(q);
      return Promise.resolve(countRows);
    });
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('create writes the subject into the requested school and tenant (FR-013, BP-ACADEMIC-SUBJECT-001)', async () => {
    await controller.create(req, {
      intent_id: '66666666-6666-4666-8666-666666666666',
      organization_id: 'school-a',
      name: 'Science',
      code: 'sci1',
    });
    expect(mockPrisma.subjects.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Science',
          tenant_id: 't1',
          organization_id: 'school-a',
          code_normalized: 'SCI1',
          needs_school_assignment: false,
        }),
      }),
    );
  });

  it('rejects a school-scoped admin creating a subject in a school outside their scope (FR-001, FR-013)', async () => {
    const scopedReq = {
      ...req,
      organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
    };

    await expect(
      controller.create(scopedReq, {
        intent_id: '66666666-6666-4666-8666-666666666666',
        organization_id: 'school-b',
        name: 'Science',
        code: 'SCI1',
      }),
    ).rejects.toThrow('School not found');
    expect(mockPrisma.subjects.create).not.toHaveBeenCalled();
  });

  it('update should scope to tenant and to a school-assigned row (FR-001)', async () => {
    await controller.update('s1', req, { name: 'Biology' } as any);
    expect(mockPrisma.subjects.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 's1', tenant_id: 't1', needs_school_assignment: false },
      }),
    );
  });

  it('update of a subject missing from the tenant is 404, never 200 {count:0} (INV-TENANCY-013)', async () => {
    mockPrisma.subjects.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      controller.update('s1', req, { name: 'Biology' } as any),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrisma.subjects.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 's1', tenant_id: 't1', needs_school_assignment: false },
      }),
    );
  });

  // ---- PRESERVATION: the legitimate flow must still work end to end ----
  it('P-F0530-unreferenced-subject-still-deletes (tenant-scoped)', async () => {
    const result = await controller.remove('s1', req);

    expect(result).toEqual({ count: 1 });
    expect(mockPrisma.subjects.deleteMany).toHaveBeenCalledWith({
      where: { id: 's1', tenant_id: 't1' },
    });
  });

  it('P-F0530-zero-dependents-does-not-409-on-any-numeric-shape', async () => {
    for (const zero of [BigInt(0), 0, '0']) {
      jest.clearAllMocks();
      countRows = [{ total: zero }];
      await expect(controller.remove('s1', req)).resolves.toEqual({ count: 1 });
    }
  });

  // ---- REGRESSION F0530(b): EVERY live cascade child must be counted ----
  // The previous fix counted 9 tables while the live DDL declares 14 cascade
  // FKs on subjects(id). A subject whose only dependants were quiz attempts,
  // practical scores, forum posts, term grade summaries, class subject
  // teachers or staff class assignments was hard-deleted and those rows were
  // cascade-erased while the API reported success.
  it.each(MUST_COUNT_TABLES)('R-F0530b-count-includes-%s', async (table) => {
    await controller.remove('s1', req);
    expect(countSql).toContain(`public.${table}`);
  });

  it('R-F0530b-counts-all-15-tables-in-one-statement', async () => {
    await controller.remove('s1', req);

    const branches = countSql.split(/\bUNION ALL\b/).length;
    expect(branches).toBe(MUST_COUNT_TABLES.length);
    // One statement inside the locked transaction, so the FOR UPDATE lock
    // still covers the counts.
    expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(2);
  });

  it.each(SECOND_LEVEL_ERASURE)(
    'R-F0530b-second-level-erasure-blocked-via-%s',
    async (table) => {
      await controller.remove('s1', req);
      expect(countSql).toContain(`public.${table}`);
    },
  );

  it('R-F0530b-count-is-scoped-by-subject_id-and-tenant_id', async () => {
    await controller.remove('s1', req);

    expect(countSql).toContain('subject_id =');
    expect(countSql).toContain('tenant_id =');
    // Both are bound parameters, once per counted table — never interpolated.
    expect(countValues).toEqual(MUST_COUNT_TABLES.flatMap(() => ['s1', 't1']));
  });

  it('R-F0530b-blocks-the-delete-when-any-dependent-exists', async () => {
    countRows = [{ total: BigInt(2) }];

    await expect(controller.remove('s1', req)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(mockPrisma.subjects.deleteMany).not.toHaveBeenCalled();
  });

  it('R-F0530b-conflict-message-reports-the-total', async () => {
    countRows = [{ total: BigInt(7) }];

    await expect(controller.remove('s1', req)).rejects.toThrow(
      /Cannot delete subject: 7 dependent record\(s\)/,
    );
  });

  // ---- An unreadable count must NOT render as "no dependents" ----
  it.each([
    ['no rows', [] as unknown],
    ['null total', [{ total: null }] as unknown],
    ['non-numeric total', [{ total: 'nope' }] as unknown],
  ])(
    'R-F0530b-fails-closed-when-the-count-is-unreadable (%s)',
    async (_label, rows) => {
      countRows = rows;

      await expect(controller.remove('s1', req)).rejects.toThrow(
        /could not read its dependent count/,
      );
      expect(mockPrisma.subjects.deleteMany).not.toHaveBeenCalled();
    },
  );

  // ---- REGRESSION F0530(a): count + delete must be ONE locked step ----
  it('R-F0530-atomic-locked-delete: guard + delete share one FOR UPDATE txn', async () => {
    await controller.remove('s1', req);

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    const lockSql = sqlTextOf(mockPrisma.$queryRaw.mock.calls[0][0]);
    expect(lockSql).toContain('public.subjects');
    expect(lockSql).toContain('FOR UPDATE');
    // Lock BEFORE the counts, counts BEFORE the delete.
    const [lockOrder, countOrder] =
      mockPrisma.$queryRaw.mock.invocationCallOrder;
    expect(lockOrder).toBeLessThan(countOrder);
    expect(countOrder).toBeLessThan(
      mockPrisma.subjects.deleteMany.mock.invocationCallOrder[0],
    );
  });

  it('R-F0530-lock-is-tenant-scoped: another tenant s subject 404s, no delete', async () => {
    lockRows = [];

    await expect(controller.remove('s1', req)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(mockPrisma.subjects.deleteMany).not.toHaveBeenCalled();
    // The dependent count never even runs for a subject we do not own.
    expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  // ========== R65: fail CLOSED on a missing/empty tenant_id ==========
  describe('falsy tenant_id fails closed (no cross-tenant write)', () => {
    const falsyReq = {
      user: { sub: 'u1', tenant_id: '' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as any;

    it('update with falsy tenant_id throws Forbidden and does NOT write', async () => {
      await expect(
        controller.update('s1', falsyReq, { name: 'Bio' } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.subjects.updateMany).not.toHaveBeenCalled();
    });

    it('remove with falsy tenant_id throws Forbidden and does NOT delete', async () => {
      await expect(controller.remove('s1', falsyReq)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(mockPrisma.subjects.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });
  });
});
