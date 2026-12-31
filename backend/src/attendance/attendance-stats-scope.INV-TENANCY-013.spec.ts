import { staffedAt } from '../teacher/teaching-assignee.spec-helper';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AttendanceStatsService } from './attendance-stats.service';
import { findStudentAttendanceRecords } from './attendance-record-read.helper';
import { renderRefusal } from '../common/testing/inv-tenancy-013-refusal.spec-helper';

/**
 * INV-TENANCY-013 — GET /attendance/stats/student/:studentId and
 * GET /attendance/stats/class/:classId carry tenant, school and resource in
 * the query that resolves the target, and refuse a sibling-school id, another
 * tenant's id and a nonexistent id with the SAME 404 (the clause's shape: a
 * record outside the caller's scope is indistinguishable from a missing one).
 * A caller with no attendance role row for the read stays 403.
 *
 * Found by an authenticated read-only test on local staging: a teacher of
 * school A got 200 for a learner/class of sibling school B and of another
 * tenant, and the sibling-school answer bound school B's attendance policy
 * (its size differed from the nonexistent-id answer). Prisma runs as
 * service_role and bypasses RLS, so the predicate must be in the query.
 *
 * The double below answers `students.findFirst` / `classes.findFirst` from an
 * in-memory table and honours only the predicates the query actually carries:
 * a lookup without the school predicate RETURNS school B's row, and the
 * register counts always return figures, so a missing predicate surfaces as
 * foreign data rather than as an empty answer.
 */
const TENANT_A = 'tenant-a';
const TENANT_X = 'tenant-x';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const SCHOOL_X = 'school-x';

interface Row {
  id: string;
  tenant_id: string;
  organization_id: string;
}

const STUDENTS: Row[] = [
  { id: 'learner-a', tenant_id: TENANT_A, organization_id: SCHOOL_A },
  { id: 'learner-b', tenant_id: TENANT_A, organization_id: SCHOOL_B },
  { id: 'learner-x', tenant_id: TENANT_X, organization_id: SCHOOL_X },
];
const CLASSES: Row[] = [
  { id: 'class-a', tenant_id: TENANT_A, organization_id: SCHOOL_A },
  { id: 'class-b', tenant_id: TENANT_A, organization_id: SCHOOL_B },
  { id: 'class-x', tenant_id: TENANT_X, organization_id: SCHOOL_X },
];

type Where = Record<string, unknown>;

/** Only id, tenant_id, organization_id and a top-level OR of school branches. */
function matches(row: Row, where: Where): boolean {
  if (where.id !== undefined && where.id !== row.id) return false;
  if (where.tenant_id !== undefined && where.tenant_id !== row.tenant_id) {
    return false;
  }
  if (
    typeof where.organization_id === 'string' &&
    where.organization_id !== row.organization_id
  ) {
    return false;
  }
  if (Array.isArray(where.OR)) {
    return (where.OR as Where[]).some((branch) => matches(row, branch));
  }
  return true;
}

function lookup(table: Row[]) {
  return jest.fn(({ where }: { where: Where }) =>
    Promise.resolve(
      (() => {
        const row = table.find((candidate) => matches(candidate, where));
        return row ? { organization_id: row.organization_id } : null;
      })(),
    ),
  );
}

function buildPrisma(
  roleRows: { role: string; organization_id: string | null }[],
) {
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
    },
    user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
    staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-a' }) },
    students: { findFirst: lookup(STUDENTS) },
    classes: { findFirst: lookup(CLASSES) },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    attendance_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({ id: 'policy', version_no: 1 }),
    },
    attendance_entries: {
      groupBy: jest
        .fn()
        .mockResolvedValue([{ status: 'present', _count: { status: 7 } }]),
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'entry-1',
          status: 'present',
          attendance_records: { date: new Date('2026-04-15T00:00:00.000Z') },
        },
      ]),
      count: jest.fn().mockResolvedValue(1),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
    work(prisma),
  );
  return staffedAt(prisma, SCHOOL_A);
}

const TEACHER_A = [{ role: 'teacher', organization_id: SCHOOL_A }];
const OUT_OF_SCOPE_LEARNERS = ['learner-b', 'learner-x', 'learner-missing'];
const OUT_OF_SCOPE_CLASSES = ['class-b', 'class-x', 'class-missing'];

function policySchools(prisma: ReturnType<typeof buildPrisma>): unknown[] {
  return prisma.attendance_policy_versions.findFirst.mock.calls.map(
    ([args]: [{ where: { organization_id: unknown } }]) =>
      args.where.organization_id,
  );
}

describe('INV-TENANCY-013 attendance stats by learner / class id', () => {
  it.each(OUT_OF_SCOPE_LEARNERS)(
    'refuses a school-A teacher the learner stats of %s with one 404 and reads no foreign policy',
    async (studentId) => {
      const prisma = buildPrisma(TEACHER_A);
      const service = new AttendanceStatsService(prisma as never);

      const refusal = service.getStudentStats(
        'teacher-a',
        studentId,
        undefined,
        undefined,
        ['teacher'],
      );

      await expect(refusal).rejects.toBeInstanceOf(NotFoundException);
      await expect(refusal).rejects.toThrow('Attendance learner not found');
      expect(policySchools(prisma)).not.toContain(SCHOOL_B);
      expect(prisma.attendance_entries.groupBy).not.toHaveBeenCalled();
    },
  );

  it('resolves the learner with tenant, school and id in ONE predicate (positive control)', async () => {
    const prisma = buildPrisma(TEACHER_A);
    const service = new AttendanceStatsService(prisma as never);

    const stats = await service.getStudentStats(
      'teacher-a',
      'learner-a',
      undefined,
      undefined,
      ['teacher'],
    );

    expect(stats.present).toBe(7);
    const studentWhere = prisma.students.findFirst.mock.calls[0][0].where;
    expect(studentWhere).toMatchObject({
      id: 'learner-a',
      tenant_id: TENANT_A,
      deleted_at: null,
    });
    expect(studentWhere.OR).toEqual([
      expect.objectContaining({ organization_id: SCHOOL_A }),
    ]);
    // A teacher's school branch also requires an enrolment in a class the
    // teacher reads registers for (the teaching relationship).
    expect(studentWhere.OR[0]).toHaveProperty('student_enrollments');
    expect(policySchools(prisma)).toEqual([SCHOOL_A, SCHOOL_A, SCHOOL_A]);
  });

  it('keeps a school-wide leader on the school predicate without a teaching link', async () => {
    const prisma = buildPrisma([
      { role: 'principal', organization_id: SCHOOL_A },
    ]);
    const service = new AttendanceStatsService(prisma as never);

    await service.getStudentStats(
      'principal-a',
      'learner-a',
      undefined,
      undefined,
      ['principal'],
    );

    const studentWhere = prisma.students.findFirst.mock.calls[0][0].where;
    expect(studentWhere.OR).toEqual([{ organization_id: SCHOOL_A }]);
    await expect(
      service.getStudentStats(
        'principal-a',
        'learner-b',
        undefined,
        undefined,
        ['principal'],
      ),
    ).rejects.toThrow('Attendance learner not found');
  });

  // Sweep: GET /attendance/student/:studentId/records keyed by the same id.
  it.each(OUT_OF_SCOPE_LEARNERS)(
    'refuses a school-A teacher the daily records of %s with the same 404',
    async (studentId) => {
      const prisma = buildPrisma(TEACHER_A);

      await expect(
        findStudentAttendanceRecords(prisma as never, 'teacher-a', studentId, {
          page: 1,
          limit: 25,
          roles: ['teacher'],
        }),
      ).rejects.toThrow('Attendance learner not found');
      expect(prisma.attendance_entries.findMany).not.toHaveBeenCalled();
    },
  );

  it('serves a school-A teacher the daily records of a school-A learner (positive control)', async () => {
    const prisma = buildPrisma(TEACHER_A);

    const page = await findStudentAttendanceRecords(
      prisma as never,
      'teacher-a',
      'learner-a',
      { page: 1, limit: 25, roles: ['teacher'] },
    );

    expect(page.data).toEqual([{ status: 'present', date: '2026-04-15' }]);
    expect(prisma.students.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'learner-a',
      tenant_id: TENANT_A,
    });
  });

  it.each(OUT_OF_SCOPE_CLASSES)(
    'refuses a school-A teacher the class stats of %s with one 404 and reads no foreign policy',
    async (classId) => {
      const prisma = buildPrisma(TEACHER_A);
      const service = new AttendanceStatsService(prisma as never);

      const refusal = service.getClassStats('teacher-a', classId, undefined, [
        'teacher',
      ]);

      await expect(refusal).rejects.toBeInstanceOf(NotFoundException);
      await expect(refusal).rejects.toThrow('Attendance class not found');
      expect(policySchools(prisma)).not.toContain(SCHOOL_B);
      expect(prisma.attendance_entries.groupBy).not.toHaveBeenCalled();
    },
  );

  it('resolves the class with tenant, school and id in ONE predicate (positive control)', async () => {
    const prisma = buildPrisma(TEACHER_A);
    const service = new AttendanceStatsService(prisma as never);

    const stats = await service.getClassStats(
      'teacher-a',
      'class-a',
      undefined,
      ['teacher'],
    );

    expect(stats.present).toBe(7);
    const classWhere = prisma.classes.findFirst.mock.calls[0][0].where;
    expect(classWhere).toMatchObject({ id: 'class-a', tenant_id: TENANT_A });
    expect(classWhere.OR).toEqual([
      expect.objectContaining({ organization_id: SCHOOL_A }),
    ]);
    expect(policySchools(prisma)).toEqual([SCHOOL_A, SCHOOL_A, SCHOOL_A]);
  });
});

describe('INV-TENANCY-013 attendance stats — verifier positive controls', () => {
  const ADMIN_TENANT_WIDE = [{ role: 'admin', organization_id: null }];

  it('serves a tenant-wide administrator a sibling-school learner and class inside its tenant', async () => {
    const prisma = buildPrisma(ADMIN_TENANT_WIDE);
    const service = new AttendanceStatsService(prisma as never);

    const learner = await service.getStudentStats(
      'admin-a',
      'learner-b',
      undefined,
      undefined,
      ['admin'],
    );
    const klass = await service.getClassStats('admin-a', 'class-b', undefined, [
      'admin',
    ]);

    expect(learner.present).toBe(7);
    expect(klass.present).toBe(7);
    expect(prisma.students.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'learner-b',
      tenant_id: TENANT_A,
    });
    expect(policySchools(prisma)).not.toContain(SCHOOL_X);
  });

  it.each(['learner-x', 'learner-missing'])(
    'refuses a tenant-wide administrator %s with the same 404 as a teacher',
    async (studentId) => {
      const prisma = buildPrisma(ADMIN_TENANT_WIDE);
      const service = new AttendanceStatsService(prisma as never);

      await expect(
        service.getStudentStats('admin-a', studentId, undefined, undefined, [
          'admin',
        ]),
      ).rejects.toThrow('Attendance learner not found');
      expect(prisma.attendance_entries.groupBy).not.toHaveBeenCalled();
    },
  );

  it.each([['parent'], ['student']])(
    'serves a %s caller (decided by ParentChildGuard) without the staff predicate',
    async (role) => {
      const prisma = buildPrisma([{ role, organization_id: SCHOOL_A }]);
      const service = new AttendanceStatsService(prisma as never);

      const stats = await service.getStudentStats(
        `user-${role}`,
        'learner-a',
        undefined,
        undefined,
        [role],
      );
      const records = await findStudentAttendanceRecords(
        prisma as never,
        `user-${role}`,
        'learner-a',
        { page: 1, limit: 25, roles: [role] },
      );

      expect(stats.present).toBe(7);
      expect(records.data).toEqual([{ status: 'present', date: '2026-04-15' }]);
      expect(prisma.students.findFirst.mock.calls[0][0].where).toEqual({
        id: 'learner-a',
        tenant_id: TENANT_A,
      });
    },
  );
});

describe('INV-TENANCY-013 attendance by-id reads — refusal shape', () => {
  it('answers sibling-school, other-tenant and missing ids with byte-identical 404s on all three reads', async () => {
    const service = (prisma: ReturnType<typeof buildPrisma>) =>
      new AttendanceStatsService(prisma as never);
    const reads = [
      (id: string) =>
        service(buildPrisma(TEACHER_A)).getStudentStats(
          'teacher-a',
          id,
          undefined,
          undefined,
          ['teacher'],
        ),
      (id: string) =>
        findStudentAttendanceRecords(
          buildPrisma(TEACHER_A) as never,
          'teacher-a',
          id,
          { page: 1, limit: 25, roles: ['teacher'] },
        ),
    ];
    for (const read of reads) {
      const refusals = await Promise.all(
        OUT_OF_SCOPE_LEARNERS.map((id) => renderRefusal(read(id))),
      );
      expect(refusals[0].status).toBe(404);
      expect(refusals[0].raw).toContain('Attendance learner not found');
      expect(refusals[1]).toEqual(refusals[0]);
      expect(refusals[2]).toEqual(refusals[0]);
    }
    const classRefusals = await Promise.all(
      OUT_OF_SCOPE_CLASSES.map((id) =>
        renderRefusal(
          service(buildPrisma(TEACHER_A)).getClassStats(
            'teacher-a',
            id,
            undefined,
            ['teacher'],
          ),
        ),
      ),
    );
    expect(classRefusals[0].status).toBe(404);
    expect(classRefusals[0].raw).toContain('Attendance class not found');
    expect(classRefusals[1]).toEqual(classRefusals[0]);
    expect(classRefusals[2]).toEqual(classRefusals[0]);
  });

  it('keeps a staff caller with no attendance role row on 403 (authorization, not scope)', async () => {
    const service = new AttendanceStatsService(buildPrisma([]) as never);

    const learner = service.getStudentStats(
      'teacher-a',
      'learner-a',
      undefined,
      undefined,
      ['teacher'],
    );
    const klass = service.getClassStats('teacher-a', 'class-a', undefined, [
      'teacher',
    ]);

    await expect(learner).rejects.toBeInstanceOf(ForbiddenException);
    await expect(klass).rejects.toBeInstanceOf(ForbiddenException);
    await expect(learner).rejects.toThrow(
      'No attendance role row authorizes this read',
    );
  });
});
