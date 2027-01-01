// Feature 62 anchor imports (FR-017 BP-TERTIARY-DEPARTMENT-VERSION-001; D3).
import type { PrismaService as Prisma62 } from '../prisma/prisma.service';
import * as t62 from './university-tertiary.spec-fixture';
import { UniversityDepartmentVersionsService as DepartmentVersions62 } from './university-department-versions.service';
import {
  NoAcademicStructureRules as NoStructureRules62,
  type AcademicStructureRule as StructureRule62,
} from './university-tertiary-ports';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityDepartmentsService } from './university-departments.service';
import { universityTestContext } from './university-test-context.spec-helper';

jest.mock('../auth/role-grants/school-capability-schools.helper', () => ({
  schoolsHolding: jest.fn(() => Promise.resolve(['leaf-1'])),
}));

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/**
 * THE TWIN — DELETE /university/departments/:id counted academic_programs and
 * university_courses, then deleted, in separate statements. BOTH child FKs are
 * ON DELETE CASCADE in the live contract (baseline.sql:10755 and :13707), so a
 * programme or course committed between the counts and the delete was uncounted
 * and then cascade-erased while BOTH requests reported success.
 */
describe('department delete / programme creation serialization', () => {
  const DEPARTMENT = '11111111-1111-4111-8111-111111111111';
  const TENANT = '22222222-2222-4222-8222-222222222222';
  const CONTEXT = universityTestContext(TENANT, 'user-1', 'none', 'leaf-1');
  const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
  // Tagged so a programme resurrected from any other source cannot pass for it.
  const PROGRAM_NAME = 'PROGRAM-WRITER-P-SAVED';

  function statefulPrisma(
    seed: {
      programs?: Array<{ id: string; name: string }>;
      courses?: Array<{ id: string; name: string }>;
    } = {},
  ) {
    let departmentExists = true;
    let departmentLockHeld = false;
    // Only the contended scenario starts a concurrent writer; the uncontended
    // tests must not block waiting for a commit that never happens.
    let writerStarted = false;
    const programs = [...(seed.programs ?? [])];
    const courses = [...(seed.courses ?? [])];
    const guardRead = deferred();
    const programCommitted = deferred();
    const lockReleased = deferred();
    const lockSql: string[] = [];
    const queryText = (query: Prisma.Sql | TemplateStringsArray) =>
      Array.isArray(query)
        ? query.join('')
        : (query as Prisma.Sql).strings.join('');

    const prisma: Record<string, unknown> = {
      // Feature 62 FR-015: the caller's operational leaves are resolved
      // first; only the TENANT under test owns one.
      organizations: {
        findMany: jest.fn(
          async ({ where }: { where: { tenant_id: string } }) =>
            where.tenant_id === TENANT ? [{ id: 'leaf-1' }] : [],
        ),
      },
      academic_departments: {
        // Only the PRE-FIX shape calls this (findFirst then bare counts). Kept
        // so the mutation test can revert the fix and still run against this
        // database instead of dying on an undefined mock.
        findFirst: jest.fn(
          async ({ where }: { where: Record<string, string> }) =>
            departmentExists &&
            where.id === DEPARTMENT &&
            where.tenant_id === TENANT
              ? { id: DEPARTMENT }
              : null,
        ),
        deleteMany: jest.fn(
          async ({ where }: { where: Record<string, string> }) => {
            // Without the lock the delete lands after the concurrent insert
            // commits — exactly the window the finding describes.
            if (!departmentLockHeld && writerStarted) {
              await programCommitted.promise;
            }
            const count =
              departmentExists &&
              where.id === DEPARTMENT &&
              where.tenant_id === TENANT
                ? 1
                : 0;
            if (count === 1) {
              departmentExists = false;
              // Mirrors academic_programs.department_id and
              // university_courses.department_id ON DELETE CASCADE.
              programs.splice(0, programs.length);
              courses.splice(0, courses.length);
            }
            return { count };
          },
        ),
      },
      academic_programs: {
        count: jest.fn(async ({ where }: { where: Record<string, string> }) => {
          guardRead.resolve();
          return where.department_id === DEPARTMENT ? programs.length : 0;
        }),
      },
      university_course_versions: { count: jest.fn(async () => 0) },
      academic_programme_drafts: { count: jest.fn(async () => 0) },
      university_courses: {
        count: jest.fn(async ({ where }: { where: Record<string, string> }) => {
          guardRead.resolve();
          return where.department_id === DEPARTMENT ? courses.length : 0;
        }),
      },
      $executeRaw: jest.fn(async () => 1),
      $queryRaw: jest.fn(async (query: Prisma.Sql | TemplateStringsArray) => {
        const text = queryText(query);
        lockSql.push(text);
        if (text.includes('FOR UPDATE')) {
          departmentLockHeld = true;
          // The lock is tenant-scoped: another tenant's SELECT matches no row.
          const values = Array.isArray(query)
            ? []
            : (query as Prisma.Sql).values;
          if (values.some((value) => value === 'f1'))
            return [{ organization_id: 'leaf-1' }];
          const scoped =
            values.includes(DEPARTMENT as never) &&
            values.includes(TENANT as never);
          return departmentExists && scoped
            ? [{ id: DEPARTMENT, faculty_id: 'f1' }]
            : [];
        }
        return [];
      }),
      $transaction: jest.fn(
        async (callback: (tx: unknown) => Promise<unknown>) => {
          try {
            return await callback(prisma);
          } finally {
            departmentLockHeld = false;
            lockReleased.resolve();
          }
        },
      ),
    };

    // A second ADMIN creating a programme under the same department. PostgreSQL
    // takes a key-share lock on the FK target for the insert, so once the
    // deleter holds FOR UPDATE this writer cannot commit until the delete does.
    const concurrentProgram = async () => {
      writerStarted = true;
      const sawDepartment = departmentExists;
      await guardRead.promise;
      if (departmentLockHeld) await lockReleased.promise;
      if (!sawDepartment || !departmentExists) {
        throw new Error('DEPARTMENT-DELETED-BEFORE-PROGRAM-WRITER-P');
      }
      const program = { id: 'program-race', name: PROGRAM_NAME };
      programs.push(program);
      programCommitted.resolve();
      return program;
    };

    return {
      service: new UniversityDepartmentsService(
        prisma as unknown as PrismaService,
      ),
      prisma,
      concurrentProgram,
      departmentExists: () => departmentExists,
      programs,
      courses,
      lockSql,
    };
  }

  it('never cascades a programme that commits after the empty-department guard', async () => {
    const db = statefulPrisma();

    const [deleted, created] = await Promise.allSettled([
      db.service.deleteDepartment(CONTEXT, DEPARTMENT),
      db.concurrentProgram(),
    ]);

    // The programme writer must NOT be told its write succeeded while the
    // cascade erases it. Exactly one of the two operations may win.
    expect(created).toMatchObject({
      status: 'rejected',
      reason: expect.objectContaining({
        message: 'DEPARTMENT-DELETED-BEFORE-PROGRAM-WRITER-P',
      }),
    });
    expect(deleted).toMatchObject({
      status: 'fulfilled',
      value: { success: true, message: 'Department deleted successfully' },
    });
    expect(db.departmentExists()).toBe(false);
    // Nothing named by the writer may survive-then-vanish silently.
    expect(db.programs).toHaveLength(0);
  });

  it('runs the counts and the delete inside ONE locking transaction', async () => {
    const db = statefulPrisma();

    await db.service.deleteDepartment(CONTEXT, DEPARTMENT);

    expect(db.prisma.$transaction as jest.Mock).toHaveBeenCalledTimes(1);
    expect(db.prisma.$executeRaw).toHaveBeenCalledWith(
      expect.objectContaining({ values: [`university-structure:${TENANT}`] }),
    );
    // The guard must be taken under SELECT ... FOR UPDATE, tenant-scoped.
    expect(db.lockSql.some((sql) => sql.includes('FOR UPDATE'))).toBe(true);
    const values = (db.prisma.$queryRaw as jest.Mock).mock.calls[0][0].values;
    expect(values).toEqual(expect.arrayContaining([DEPARTMENT, TENANT]));
  });

  // ── PRESERVATION: the legitimate flows must still work end to end ──

  it('deletes an empty department on the uncontended happy path', async () => {
    const db = statefulPrisma();

    const result = await db.service.deleteDepartment(CONTEXT, DEPARTMENT);

    expect(result).toEqual({
      success: true,
      message: 'Department deleted successfully',
    });
    expect(db.departmentExists()).toBe(false);
    expect(
      (db.prisma.academic_departments as { deleteMany: jest.Mock }).deleteMany,
    ).toHaveBeenCalledWith({
      where: {
        id: DEPARTMENT,
        tenant_id: TENANT,
        faculties: { tenant_id: TENANT, organization_id: { in: ['leaf-1'] } },
        chair_id: null,
        deputy_chair_id: null,
      },
    });
  });

  it('preserves the department and reports Conflict when a programme exists', async () => {
    const db = statefulPrisma({
      programs: [
        { id: 'p-1', name: 'BSc Existing' },
        { id: 'p-2', name: 'MSc Existing' },
      ],
    });

    await expect(
      db.service.deleteDepartment(CONTEXT, DEPARTMENT),
    ).rejects.toThrow(ConflictException);
    await expect(
      db.service.deleteDepartment(CONTEXT, DEPARTMENT),
      // The operator-facing counts must survive the move into the transaction.
    ).rejects.toThrow(
      'Cannot delete department with 2 programs and 0 courses. Remove them first.',
    );
    expect(db.departmentExists()).toBe(true);
    expect(db.programs).toHaveLength(2);
    expect(
      (db.prisma.academic_departments as { deleteMany: jest.Mock }).deleteMany,
    ).not.toHaveBeenCalled();
  });

  it('preserves the department and reports Conflict when a course exists', async () => {
    const db = statefulPrisma({
      courses: [{ id: 'c-1', name: 'CS101' }],
    });

    await expect(
      db.service.deleteDepartment(CONTEXT, DEPARTMENT),
    ).rejects.toThrow(
      'Cannot delete department with 0 programs and 1 courses. Remove them first.',
    );
    expect(db.departmentExists()).toBe(true);
    expect(db.courses).toHaveLength(1);
    expect(
      (db.prisma.academic_departments as { deleteMany: jest.Mock }).deleteMany,
    ).not.toHaveBeenCalled();
  });

  it('404s for a department in another tenant instead of a no-op success', async () => {
    const db = statefulPrisma();

    await expect(
      db.service.deleteDepartment(
        universityTestContext(OTHER_TENANT),
        DEPARTMENT,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(db.departmentExists()).toBe(true);
    expect(
      (db.prisma.academic_departments as { deleteMany: jest.Mock }).deleteMany,
    ).not.toHaveBeenCalled();
  });
});

// Spec: features/feature-62-institution-model.md FR-017
// (BP-TERTIARY-DEPARTMENT-VERSION-001), Test Coverage Map row D3.
// Written, not run (owner order 2026-11-10).
describe('BP-TERTIARY-DEPARTMENT-VERSION-001', () => {
  const ctx = t62.tertiaryContext([t62.SCHOOL_A]);
  const FACULTY_V = t62.intent(7001);
  const flat: StructureRule62 = {
    model: 'flat',
    allowDepartmentNesting: false,
    ruleRef: 'rule-flat-v1',
  };
  const parented: StructureRule62 = {
    model: 'parented',
    allowDepartmentNesting: true,
    ruleRef: 'rule-parented-v3',
  };

  function setup(rule: StructureRule62 | null) {
    const prisma = t62.tertiaryPrisma();
    prisma.academic_departments.findFirst.mockResolvedValue({
      id: t62.DEPARTMENT,
      faculties: { organization_id: t62.SCHOOL_A },
    });
    prisma.department_versions.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({
          id: t62.intent(7100),
          created_at: new Date(),
          publication_state: 'draft',
          published_at: null,
          ...data,
        }),
    );
    const rules =
      rule === null
        ? new NoStructureRules62()
        : { currentRule: jest.fn().mockResolvedValue(rule) };
    const service = new DepartmentVersions62(
      prisma as unknown as Prisma62,
      t62.allowAllGrants(),
      rules,
    );
    return { prisma, service };
  }
  const body = (overrides: Record<string, unknown> = {}) => ({
    intent_id: t62.intent(1),
    department_name: 'Computing',
    department_code: 'CS',
    ...overrides,
  });

  it('BP-TERTIARY-DEPARTMENT-VERSION-AC-001: Department versions follow the structure model and preserve references', async () => {
    // No structure rule version: refused (deny by default).
    const none = setup(null);
    await t62.expectCode(
      none.service.createDraft(ctx, t62.DEPARTMENT, body()),
      'TERTIARY.STRUCTURE.RULE_MISSING',
    );
    expect(none.prisma.department_versions.create).not.toHaveBeenCalled();

    // A flat model may omit a faculty and records the rule it was made under.
    const flatCase = setup(flat);
    const view = await flatCase.service.createDraft(
      ctx,
      t62.DEPARTMENT,
      body(),
    );
    expect(flatCase.prisma.department_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: t62.TENANT,
        structure_model: 'flat',
        structure_rule_ref: 'rule-flat-v1',
        faculty_version_id: null,
      }),
    });
    expect(view.authority_effect).toBe('none');

    // A parented model refuses a missing parent and a cross-school parent.
    const parentedCase = setup(parented);
    await t62.expectCode(
      parentedCase.service.createDraft(ctx, t62.DEPARTMENT, body()),
      'TERTIARY.STRUCTURE.INVALID',
    );
    await expect(
      parentedCase.service.createDraft(
        ctx,
        t62.DEPARTMENT,
        body({ faculty_version_id: FACULTY_V }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: { reason: 'cross_school_parent' },
      }),
    });
    expect(
      parentedCase.prisma.department_versions.create,
    ).not.toHaveBeenCalled();

    // Nesting where the rule disallows it is refused before commit.
    const nested = setup(flat);
    await expect(
      nested.service.createDraft(
        ctx,
        t62.DEPARTMENT,
        body({ parent_department_version_id: t62.intent(7002) }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: { reason: 'nesting_not_allowed' },
      }),
    });

    // A move/rename is a new linked version; historical references and the
    // legacy department row (programmes, appointments) are never rewritten.
    const move = setup(flat);
    move.prisma.department_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: t62.intent(7100), version_no: 1 });
    await move.service.createDraft(
      ctx,
      t62.DEPARTMENT,
      body({
        intent_id: t62.intent(2),
        base_version_id: t62.intent(7100),
        department_name: 'Computer Science',
      }),
    );
    expect(move.prisma.department_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version_no: 2,
        supersedes_id: t62.intent(7100),
        stable_id: t62.DEPARTMENT,
      }),
    });
    expect(move.prisma.academic_departments.update).not.toHaveBeenCalled();
    expect(
      move.prisma.academic_office_appointments.update,
    ).not.toHaveBeenCalled();
    expect(
      move.prisma.academic_office_appointments.updateMany,
    ).not.toHaveBeenCalled();
  });
});
