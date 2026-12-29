/**
 * Feature 01 FR-002 (BP-ATTENDANCE-CAPTURE-001): a teacher holding only a
 * grant (no role label) lists the classes the configured session open accepts
 * for them, and nothing else. Prisma runs as service_role, so the tenant and
 * school predicates evaluated here are the only isolation on this path.
 */
import { ForbiddenException } from '@nestjs/common';
import { RolesGuard } from '../auth/roles.guard';
import { AttendanceMarkableClassesController } from './attendance-markable-classes.controller';
import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';
import { requireAttendanceCaptureGrants } from './attendance-capture-grant.helper';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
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

const OWN = ['class-1-homeroom', 'class-2-section-homeroom', 'class-3-subject'];

function world(): TeacherWorld {
  const w = teacherWorld();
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
  return controller.findMarkableClasses(req as never, page);
}

const ids = (result: { data: { id: string }[] }) =>
  result.data.map((row) => row.id);

describe('FR-002 markable classes for a grant-only teacher', () => {
  it('FR-002 lists exactly their homeroom, section homeroom and subject classes', async () => {
    const w = world();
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
    const w = world();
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
    const w = world();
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
    const rest = await controller.findMarkableClasses(req as never, {
      page: 1,
      limit: 2,
      cursor: OWN[1],
    });
    expect(ids(rest)).toEqual(OWN.slice(2));
    expect(rest.meta).toMatchObject({ hasMore: false, nextCursor: null });
    expect(ids(await list(w, {}, { page: 2, limit: 2 }))).toEqual(OWN.slice(2));
  });

  it('FR-002 an assigned-nowhere grant holder lists nothing', async () => {
    const w = world();
    seedStaff(w, 'teacher-without-classes');
    seedTeacherGrant(w, { principal_id: 'teacher-without-classes' });
    expect(ids(await list(w, { user: 'teacher-without-classes' }))).toEqual([]);
  });

  it('FR-002 a caller with no label and no grant is refused before a class is read', async () => {
    const w = world();
    await expect(list(w)).rejects.toThrow(ForbiddenException);
    expect(w.db.classes.findMany).not.toHaveBeenCalled();
  });

  it.each([
    ['revoked', { status: 'REVOKED' }],
    ['expired', { effective_to: new Date('2020-01-01T00:00:00Z') }],
    ['another tenant', { tenant_id: TENANT_B }],
    ['a non-teacher', { role: 'school_administrator' }],
  ])('FR-002 a grant that is %s admits nothing', async (_name, over) => {
    const w = world();
    seedTeacherGrant(w, over);
    await expect(list(w)).rejects.toThrow(ForbiddenException);
  });

  it('FR-002 a grant in the sibling school lists only that school', async () => {
    const w = world();
    seedTeacherGrant(w, { organization_id: SCHOOL_A2 });
    expect(ids(await list(w))).toEqual([
      'class-7-sibling-school',
      'class-9-sibling-section',
    ]);
  });

  it('FR-002 never lists another tenant class that one of their sections points at', async () => {
    const w = world();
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

  it('FR-002 an impersonated request is refused and reads no grant', async () => {
    const w = world();
    seedTeacherGrant(w);
    await expect(list(w, { impersonated: true })).rejects.toThrow(
      'Role-grant authority is not available while impersonating.',
    );
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('INV-TRUTH-001 a failed role read surfaces and is not replaced by the grant', async () => {
    const w = world();
    seedTeacherGrant(w);
    const roles = jest
      .spyOn(RolesGuard.prototype, 'canActivate')
      .mockRejectedValueOnce(new Error('role read unavailable'));
    await expect(list(w)).rejects.toThrow('role read unavailable');
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
    roles.mockRestore();
  });

  it('INV-TRUTH-001 a failed grant read surfaces, never as a refusal', async () => {
    const w = world();
    seedTeacherGrant(w);
    w.db.access_grants.findMany.mockRejectedValue(
      new Error('grant read unavailable'),
    );
    await expect(list(w)).rejects.toThrow('grant read unavailable');
  });

  it('FR-002 the labelled teacher keeps the role-row answer', async () => {
    const w = world();
    seedLabel(w, 'teacher', SCHOOL_A);
    seedTeacherGrant(w);
    // Unchanged: the role-row predicate, class by class. It does not read
    // class_subjects.effective_to, so the ended assignment is still listed here
    // (the grant path does not list it).
    expect(ids(await list(w))).toEqual([...OWN, 'class-5-ended']);
    expect(w.db.class_subjects.findFirst).toHaveBeenCalled();
  });

  it('FR-002 a label that admits nothing here does not hide the grant', async () => {
    const w = world();
    seedLabel(w, 'librarian', SCHOOL_A);
    seedTeacherGrant(w);
    expect(ids(await list(w))).toEqual(OWN);
  });
});
