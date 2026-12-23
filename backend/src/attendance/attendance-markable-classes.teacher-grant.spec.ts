/**
 * Feature 01 FR-002 (BP-ATTENDANCE-CAPTURE-001): a teacher holding only a
 * grant (no role label) lists the classes the configured session open accepts
 * for them, and nothing else. Prisma runs as service_role, so the tenant and
 * school predicates evaluated here are the only isolation on this path.
 */
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { RolesGuard } from '../auth/roles.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { AttendanceMarkableClassesController } from './attendance-markable-classes.controller';
import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';
import { requireAttendanceCaptureGrants } from './attendance-capture-grant.helper';
import {
  loadTeacherAssignedCohortIds,
  resolveGrantedAttendanceCohort,
} from './attendance-grant-cohort.helper';
import {
  OTHER_TEACHER,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  TEACHER,
  TENANT_A,
  TENANT_B,
  admit,
  seedAssignment,
  seedClass,
  seedLabel,
  seedSectionHomeroom,
  seedStaff,
  seedTeacherGrant,
  teacherRequest,
  teacherWorld,
  type RequestOver,
  type TeacherWorld,
} from './teacher-grant-read.spec-helper';
import { TeacherGrantReadGuard } from './teacher-grant-read.guard';

const OWN = ['class-1-homeroom', 'class-2-section-homeroom', 'class-3-subject'];

async function world(): Promise<TeacherWorld> {
  const w = await teacherWorld();
  const staff = seedStaff(w);
  seedStaff(w, OTHER_TEACHER);
  seedClass(w, { id: 'class-1-homeroom', homeroom: staff });
  seedClass(w, { id: 'class-2-section-homeroom' });
  seedSectionHomeroom(w, 'class-2-section-homeroom', staff);
  seedClass(w, { id: 'class-3-subject' });
  seedAssignment(w, 'class-3-subject', 'maths');
  // Never theirs: another teacher's, an ended assignment, a past year.
  seedClass(w, { id: 'class-4-other-teacher' });
  seedAssignment(w, 'class-4-other-teacher', 'maths', {
    teacher: OTHER_TEACHER,
  });
  seedClass(w, { id: 'class-5-ended' });
  seedAssignment(w, 'class-5-ended', 'maths', {
    effectiveTo: new Date('2020-01-01T00:00:00Z'),
  });
  seedClass(w, {
    id: 'class-6-past-year',
    homeroom: staff,
    currentYear: false,
  });
  // Related to them, but outside the grant: sibling school, other tenant.
  seedClass(w, {
    id: 'class-7-sibling-school',
    school: SCHOOL_A2,
    homeroom: staff,
  });
  seedClass(w, {
    id: 'class-8-other-tenant',
    tenant: TENANT_B,
    school: SCHOOL_B,
    homeroom: staff,
  });
  // A section homeroom in the sibling school: the section read names no school,
  // so only the class query's school predicate keeps it out.
  seedClass(w, { id: 'class-9-sibling-section', school: SCHOOL_A2 });
  seedSectionHomeroom(w, 'class-9-sibling-section', staff);
  return w;
}

async function list(
  w: TeacherWorld,
  over: RequestOver = {},
  page = { page: 1, limit: 100 },
) {
  const req = teacherRequest(w, over);
  await admit(
    AttendanceMarkableClassesController,
    'findMarkableClasses',
    req,
    w.prisma,
  );
  const controller = new AttendanceMarkableClassesController(
    new AttendanceMarkableClassesService(w.prisma),
  );
  return controller.findMarkableClasses(req, page);
}

const ids = (result: { data: { id: string }[] }) =>
  result.data.map((row) => row.id);

/** The role refusal both routes answered before the grant path existed. */
const roleRefusal = (message: unknown) => ({
  response: {
    statusCode: 403,
    error: 'Forbidden',
    code: ErrorCode.OPERATION_NOT_PERMITTED,
    message,
  },
});
const NO_ROLES = 'No roles assigned to this user';
const WRONG_ROLE = expect.stringContaining('Insufficient permissions.');

describe('FR-002 markable classes for a grant-only teacher', () => {
  it('FR-002 lists exactly their homeroom, section homeroom and subject classes', async () => {
    const w = await world();
    seedTeacherGrant(w);
    const result = await list(w);
    expect(ids(result)).toEqual(OWN);
    expect(result.meta).toEqual({
      page: 1,
      limit: 100,
      hasMore: false,
      nextCursor: null,
    });
  });

  it('FR-002 lists exactly what the configured session open accepts', async () => {
    const w = await world();
    seedTeacherGrant(w);
    const grants = await requireAttendanceCaptureGrants(
      w.prisma,
      TEACHER,
      TENANT_A,
    );
    const accepted: string[] = [];
    for (const row of w.db.classes.rows) {
      const current = (row.academic_years as { is_current: boolean })
        .is_current;
      try {
        await resolveGrantedAttendanceCohort(
          w.prisma,
          TEACHER,
          TENANT_A,
          row.id as string,
          grants,
        );
        if (current) accepted.push(row.id as string);
      } catch (error) {
        if (!(error instanceof ForbiddenException)) throw error;
      }
    }
    expect(ids(await list(w))).toEqual(accepted.sort());
  });

  it('FR-002 pages by the class-id cursor', async () => {
    const w = await world();
    seedTeacherGrant(w);
    const first = await list(w, {}, { page: 1, limit: 2 });
    expect(ids(first)).toEqual(OWN.slice(0, 2));
    expect(first.meta).toMatchObject({ hasMore: true, nextCursor: OWN[1] });
    const controller = new AttendanceMarkableClassesController(
      new AttendanceMarkableClassesService(w.prisma),
    );
    const req = teacherRequest(w);
    await admit(
      AttendanceMarkableClassesController,
      'findMarkableClasses',
      req,
      w.prisma,
    );
    const rest = await controller.findMarkableClasses(req, {
      page: 1,
      limit: 2,
      cursor: OWN[1],
    });
    expect(ids(rest)).toEqual(OWN.slice(2));
    expect(rest.meta).toMatchObject({ hasMore: false, nextCursor: null });
    expect(ids(await list(w, {}, { page: 2, limit: 2 }))).toEqual(OWN.slice(2));
  });

  it('FR-002 an assigned-nowhere grant holder lists nothing', async () => {
    const w = await world();
    seedStaff(w, 'teacher-without-classes');
    seedTeacherGrant(w, { principal_id: 'teacher-without-classes' });
    expect(ids(await list(w, { user: 'teacher-without-classes' }))).toEqual([]);
  });

  it('FR-002 a caller with no label and no grant is refused before a class is read', async () => {
    const w = await world();
    await expect(list(w)).rejects.toThrow(ForbiddenException);
    expect(w.db.classes.findMany).not.toHaveBeenCalled();
  });

  it.each([
    ['revoked', { status: 'REVOKED' }],
    ['expired', { effective_to: new Date('2020-01-01T00:00:00Z') }],
    ['another tenant', { tenant_id: TENANT_B }],
    ['a non-teacher', { role: 'school_administrator' }],
  ])('FR-002 a grant that is %s admits nothing', async (_name, over) => {
    const w = await world();
    seedTeacherGrant(w, over);
    await expect(list(w)).rejects.toThrow(ForbiddenException);
  });

  it('FR-002 a grant in the sibling school lists only that school', async () => {
    const w = await world();
    seedTeacherGrant(w, { organization_id: SCHOOL_A2 });
    expect(ids(await list(w))).toEqual([
      'class-7-sibling-school',
      'class-9-sibling-section',
    ]);
  });

  it('FR-002 never lists another tenant class that one of their sections points at', async () => {
    const w = await world();
    seedTeacherGrant(w);
    seedClass(w, { id: 'class-0-foreign', tenant: TENANT_B, school: SCHOOL_A });
    w.db.class_sections.rows.push({
      id: 'section-pointing-across',
      class_id: 'class-0-foreign',
      tenant_id: TENANT_A,
      class_teacher_id: seedStaff(w),
    });
    expect(ids(await list(w))).toEqual(OWN);
  });

  it('FR-002 a grant-only impersonated request is refused and reads no grant', async () => {
    const w = await world();
    seedTeacherGrant(w);
    await expect(list(w, { impersonated: true })).rejects.toMatchObject(
      roleRefusal(NO_ROLES),
    );
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('FR-002 impersonation never admits by grant beside another label', async () => {
    const w = await world();
    seedLabel(w, 'librarian', SCHOOL_A);
    seedTeacherGrant(w);
    await expect(list(w, { impersonated: true })).rejects.toMatchObject(
      roleRefusal(WRONG_ROLE),
    );
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('FR-002 a labelled teacher under impersonation is decided by the role rows', async () => {
    const w = await world();
    seedLabel(w, 'teacher', SCHOOL_A);
    seedTeacherGrant(w);
    expect(ids(await list(w, { impersonated: true }))).toEqual([
      ...OWN,
      'class-5-ended',
    ]);
  });

  it.each([
    ['no label', null, NO_ROLES],
    ['a parent', 'parent', WRONG_ROLE],
    ['a student', 'student', WRONG_ROLE],
    ['a librarian', 'librarian', WRONG_ROLE],
  ])(
    'FR-002 %s without a grant keeps the role refusal and its registered code',
    async (_name, role, message) => {
      const w = await world();
      if (role) seedLabel(w, role, SCHOOL_A);
      await expect(list(w)).rejects.toMatchObject(roleRefusal(message));
    },
  );

  it('FR-005 the class read names the tenant on the class, not only on its year', async () => {
    const w = await world();
    seedTeacherGrant(w);
    seedClass(w, { id: 'class-0-foreign', tenant: TENANT_B, school: SCHOOL_A });
    const foreign = w.db.classes.rows.find((r) => r.id === 'class-0-foreign')!;
    foreign.academic_years = { tenant_id: TENANT_A, is_current: true };
    w.db.class_sections.rows.push({
      id: 'section-pointing-across',
      class_id: 'class-0-foreign',
      tenant_id: TENANT_A,
      class_teacher_id: seedStaff(w),
    });
    expect(ids(await list(w))).toEqual(OWN);
  });

  it('FR-005 the class read names the tenant on the year, not only on the class', async () => {
    const w = await world();
    seedTeacherGrant(w);
    seedClass(w, { id: 'class-0-foreign-year', homeroom: seedStaff(w) });
    const own = w.db.classes.rows.find((r) => r.id === 'class-0-foreign-year')!;
    own.academic_years = { tenant_id: TENANT_B, is_current: true };
    expect(ids(await list(w))).toEqual(OWN);
  });

  it('FR-002 a departed staff record keeps no homeroom class', async () => {
    const w = await world();
    seedTeacherGrant(w);
    for (const row of w.db.staff.rows)
      if (row.user_id === TEACHER) row.deleted_at = new Date();
    // The live subject assignment is its own relationship and stays.
    expect(ids(await list(w))).toEqual(['class-3-subject']);
  });

  it('INV-TRUTH-001 a failed role read surfaces and is not replaced by the grant', async () => {
    const w = await world();
    seedTeacherGrant(w);
    const roles = jest
      .spyOn(RolesGuard.prototype, 'canActivate')
      .mockRejectedValueOnce(new Error('role read unavailable'));
    await expect(list(w)).rejects.toThrow('role read unavailable');
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
    roles.mockRestore();
  });

  it('INV-TRUTH-001 a failed grant read surfaces, never as a refusal', async () => {
    const w = await world();
    seedTeacherGrant(w);
    w.db.access_grants.findMany.mockRejectedValue(
      new Error('grant read unavailable'),
    );
    await expect(list(w)).rejects.toThrow('grant read unavailable');
  });

  it('FR-002 the labelled teacher keeps the role-row answer', async () => {
    const w = await world();
    seedLabel(w, 'teacher', SCHOOL_A);
    seedTeacherGrant(w);
    // Unchanged: the role-row predicate, class by class. It does not read
    // class_subjects.effective_to, so the ended assignment is still listed here
    // (the grant path does not list it).
    expect(ids(await list(w))).toEqual([...OWN, 'class-5-ended']);
    expect(w.db.class_subjects.findFirst).toHaveBeenCalled();
  });

  it('FR-002 a label that admits nothing here does not hide the grant', async () => {
    const w = await world();
    seedLabel(w, 'librarian', SCHOOL_A);
    seedTeacherGrant(w);
    expect(ids(await list(w))).toEqual(OWN);
  });
});

describe('FR-005 every read of the own cohort set is bounded', () => {
  const cohorts = (w: TeacherWorld) =>
    loadTeacherAssignedCohortIds(w.prisma, TEACHER, TENANT_A, [SCHOOL_A]);

  /** One class that is theirs by assignment, so no case passes on nothing. */
  async function base(): Promise<TeacherWorld> {
    const w = await teacherWorld();
    seedClass(w, { id: 'class-mine' });
    seedAssignment(w, 'class-mine', 'maths');
    return w;
  }

  it('FR-005 reads the staff record of the request tenant only', async () => {
    const w = await base();
    const elsewhere = seedStaff(w, TEACHER, TENANT_B);
    seedClass(w, { id: 'class-a', homeroom: elsewhere });
    await expect(cohorts(w)).resolves.toEqual(['class-mine']);
  });

  it.each([
    ['of the request tenant', TENANT_B, SCHOOL_A],
    ['of the granted schools', TENANT_A, SCHOOL_A2],
  ])('FR-005 reads homeroom classes %s only', async (_name, tenant, school) => {
    const w = await base();
    seedClass(w, { id: 'class-b', tenant, school, homeroom: seedStaff(w) });
    await expect(cohorts(w)).resolves.toEqual(['class-mine']);
  });

  it('FR-005 reads section homerooms of the request tenant only', async () => {
    const w = await base();
    seedClass(w, { id: 'class-a' });
    w.db.class_sections.rows.push({
      id: 'section-of-another-tenant',
      class_id: 'class-a',
      tenant_id: TENANT_B,
      class_teacher_id: seedStaff(w),
    });
    await expect(cohorts(w)).resolves.toEqual(['class-mine']);
  });

  it('FR-005 reads its own homeroom sets in bounded pages and drops none', async () => {
    const w = await teacherWorld();
    const staff = seedStaff(w);
    const expected: string[] = [];
    for (let n = 100; n < 350; n += 1) {
      seedClass(w, { id: `homeroom-${n}`, homeroom: staff });
      seedClass(w, { id: `section-${n}` });
      seedSectionHomeroom(w, `section-${n}`, staff);
      expected.push(`homeroom-${n}`, `section-${n}`);
    }
    expect((await cohorts(w)).sort()).toEqual(expected.sort());
    for (const [query] of [
      ...w.db.classes.findMany.mock.calls,
      ...w.db.class_sections.findMany.mock.calls,
    ])
      expect(query?.take).toBeLessThanOrEqual(100);
  });
});

// The one-class reader the configured session open uses holds the same three
// relationship predicates as the set reader.
describe('FR-005 the one-class teacher assignment is bounded', () => {
  async function open(w: TeacherWorld, classId: string) {
    seedTeacherGrant(w);
    const grants = await requireAttendanceCaptureGrants(
      w.prisma,
      TEACHER,
      TENANT_A,
    );
    return resolveGrantedAttendanceCohort(
      w.prisma,
      TEACHER,
      TENANT_A,
      classId,
      grants,
    );
  }
  const NOT_ASSIGNED =
    'You can only take attendance for a class you are assigned to';

  it('FR-005 reads the staff record of the request tenant only', async () => {
    const w = await teacherWorld();
    const elsewhere = seedStaff(w, TEACHER, TENANT_B);
    seedClass(w, { id: 'class-a', homeroom: elsewhere });
    await expect(open(w, 'class-a')).rejects.toThrow(NOT_ASSIGNED);
  });

  it('FR-002 a departed staff record opens no homeroom class', async () => {
    const w = await teacherWorld();
    seedClass(w, { id: 'class-a', homeroom: seedStaff(w) });
    w.db.staff.rows[0].deleted_at = new Date();
    await expect(open(w, 'class-a')).rejects.toThrow(NOT_ASSIGNED);
  });

  it('FR-005 reads the section homeroom of the request tenant only', async () => {
    const w = await teacherWorld();
    seedClass(w, { id: 'class-a' });
    w.db.class_sections.rows.push({
      id: 'section-of-another-tenant',
      class_id: 'class-a',
      tenant_id: TENANT_B,
      class_teacher_id: seedStaff(w),
    });
    await expect(open(w, 'class-a')).rejects.toThrow(NOT_ASSIGNED);
  });
});

describe('INV-SEC-003 the grant read guard admits its legitimate callers', () => {
  function decide(w: TeacherWorld) {
    const guard = new TeacherGrantReadGuard(new Reflector(), w.prisma);
    const context = new ExecutionContextHost(
      [teacherRequest(w)],
      AttendanceMarkableClassesController,
      // The guard reads this handler's metadata; it is never called.
      Object.getOwnPropertyDescriptor(
        AttendanceMarkableClassesController.prototype,
        'findMarkableClasses',
      )?.value,
    );
    return guard.canActivate(context);
  }

  it('FR-002 admits a labelled teacher by the role rows', async () => {
    const w = await teacherWorld();
    seedLabel(w, 'teacher', SCHOOL_A);
    await expect(decide(w)).resolves.toBe(true);
  });

  it('FR-002 admits a grant-only teacher by the live grant', async () => {
    const w = await teacherWorld();
    seedTeacherGrant(w);
    await expect(decide(w)).resolves.toBe(true);
  });
});
