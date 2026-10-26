import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { StudentsCoreService } from '../students/students-core.service';
import { StudentsService } from '../students/students.service';
import { StudentsMutationsService } from '../students/students-mutations.service';
import { StudentsProfileService } from '../students/students-profile.service';
import { EnrollmentsListsService } from '../enrollments/enrollments-lists.service';
import { EnrollmentsQueryService } from '../enrollments/enrollments-query.service';
import { StudentEnrollmentsCompatService } from '../enrollments/student-enrollments-compat.service';
import { matches, type Row } from './testing/in-memory-where';
import {
  scopeFromRoleRows,
  type ActorRoleRow,
} from './organization-scope.helper';
import {
  studentListScopeWhere,
  type StudentListReader,
} from './student-list-scope.helper';

/**
 * INV-TENANCY-013 (R-SS1) — a teacher's student LISTS and AGGREGATES cover
 * only the students the teacher teaches, the same relationship the by-id read
 * requires. The fake evaluates the WHERE the code sends, so a dropped
 * teaching predicate shows up as a wrong id set or count.
 *
 * Two schools, two teaching teachers (class teacher, timetable-only), one
 * teacher who teaches nobody, and one admin of school 1.
 */
const A = 'tenant-a';
const S1 = 'school-1';
const S2 = 'school-2';
const year = (is_current: boolean) => ({ tenant_id: A, is_current });
const timetable = (organization_id: string, is_current = true) => ({
  tenant_id: A,
  organization_id,
  is_active: true,
  academic_years: year(is_current),
});

const staff: Row[] = [
  { id: 'st-1', user_id: 'u-class-teacher-1', organization_id: S1 },
  { id: 'st-3', user_id: 'u-timetable-teacher-1', organization_id: S1 },
  { id: 'st-0', user_id: 'u-idle-teacher-1', organization_id: S1 },
  { id: 'st-2', user_id: 'u-class-teacher-2', organization_id: S2 },
].map((row) => ({ ...row, tenant_id: A, deleted_at: null }));

const section = (
  id: string,
  class_teacher_id: string | null,
  entries: Row[] = [],
) => ({
  id,
  tenant_id: A,
  class_teacher_id,
  timetable_entries: entries,
});
const sections = {
  one: section('sec-1', 'st-1'),
  oneB: section('sec-1b', null, [
    {
      tenant_id: A,
      teacher_id: 'st-3',
      timetables: timetable(S1),
    },
  ]),
  // A stale timetable of a closed year assigns st-3 to sec-1c: grants nothing.
  oneStale: section('sec-1c', null, [
    {
      tenant_id: A,
      teacher_id: 'st-3',
      timetables: timetable(S1, false),
    },
  ]),
  oneOther: section('sec-1x', null),
  two: section('sec-2', 'st-2'),
  twoOther: section('sec-2x', null),
};

const enrol = (
  class_sections: ReturnType<typeof section>,
  status = 'enrolled',
  current = true,
) => ({
  tenant_id: A,
  deleted_at: null,
  status,
  academic_years: year(current),
  academic_year_id: current ? 'year-now' : 'year-old',
  class_section_id: class_sections.id,
  class_sections,
});

const students: Row[] = [
  ['s1-class', S1, [enrol(sections.one)]],
  ['s1-timetable', S1, [enrol(sections.oneB)]],
  ['s1-stale-timetable', S1, [enrol(sections.oneStale)]],
  ['s1-untaught', S1, [enrol(sections.oneOther)]],
  ['s1-withdrawn', S1, [enrol(sections.one, 'withdrawn')]],
  ['s1-last-year', S1, [enrol(sections.one, 'enrolled', false)]],
  ['s2-class', S2, [enrol(sections.two)]],
  ['s2-untaught', S2, [enrol(sections.twoOther)]],
].map(([id, organization_id, student_enrollments]) => ({
  id,
  tenant_id: A,
  organization_id,
  current_status: 'active',
  deleted_at: null,
  created_at: new Date(),
  updated_at: new Date(),
  student_enrollments,
}));

const enrollments: Row[] = students.flatMap((student) =>
  (student.student_enrollments as Row[]).map((row, index) => ({
    ...row,
    id: `e-${String(student.id)}-${index}`,
    student_id: student.id,
    created_at: new Date(),
    students: student,
  })),
);

const rows = (...r: [string, string | null][]): ActorRoleRow[] =>
  r.map(([role, organization_id]) => ({ role, organization_id }));
const reader = (
  userId: string,
  authorizedRoleRows: ActorRoleRow[],
): StudentListReader => ({
  userId,
  authorizedRoleRows,
  organizationScope: scopeFromRoleRows(authorizedRoleRows),
});

const classTeacher1 = reader('u-class-teacher-1', rows(['teacher', S1]));
const timetableTeacher1 = reader(
  'u-timetable-teacher-1',
  rows(['teacher', S1]),
);
const classTeacher2 = reader('u-class-teacher-2', rows(['teacher', S2]));
const idleTeacher1 = reader('u-idle-teacher-1', rows(['teacher', S1]));
const admin1 = reader('u-admin-1', rows(['admin', S1]));
const tenantAdmin = reader('u-admin-t', rows(['admin', null]));
// Admin of school 1 but only a teacher in school 2: school 1 stays school-wide,
// school 2 narrows to what the teacher teaches there.
const adminOneTeacherTwo = reader(
  'u-class-teacher-2',
  rows(['admin', S1], ['teacher', S2]),
);

const ids = (list: Row[]) => list.map((row) => row.id).sort();

describe('teacher lists and aggregates cover only taught students (INV-TENANCY-013)', () => {
  let studentsSvc: StudentsService;
  let lists: EnrollmentsListsService;
  let query: EnrollmentsQueryService;
  let compat: StudentEnrollmentsCompatService;
  let prisma: Record<string, unknown>;

  const studentIds = async (r: StudentListReader) =>
    ids(
      (
        await studentsSvc.findAll({
          userId: r.userId,
          organizationScope: r.organizationScope,
          authorizedRoleRows: r.authorizedRoleRows,
          limit: 100,
        })
      ).data as Row[],
    );
  const enrollmentStudents = async (r: StudentListReader) =>
    [
      ...new Set(
        ((await lists.findAll(A, r, { limit: 100 })).data as Row[]).map(
          (row) => row.student_id,
        ),
      ),
    ].sort();

  beforeEach(async () => {
    const studentFake = {
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        students.filter((row) => matches(row, where)),
      ),
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          students.find((row) => matches(row, where)) ?? null,
      ),
      count: jest.fn(
        async ({ where }: { where: Row }) =>
          students.filter((row) => matches(row, where)).length,
      ),
    };
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: A }) },
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      staff: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            staff.find((row) => matches(row, where)) ?? null,
        ),
      },
      students: studentFake,
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
        fn({ students: studentFake }),
      ),
      student_enrollments: {
        findMany: jest.fn(async ({ where }: { where: Row }) =>
          enrollments.filter((row) => matches(row, where)),
        ),
        count: jest.fn(
          async ({ where }: { where: Row }) =>
            enrollments.filter((row) => matches(row, where)).length,
        ),
      },
    };
    const module = await Test.createTestingModule({
      providers: [
        StudentsService,
        StudentsCoreService,
        StudentsProfileService,
        EnrollmentsListsService,
        EnrollmentsQueryService,
        StudentEnrollmentsCompatService,
        { provide: StudentsMutationsService, useValue: {} },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    studentsSvc = module.get(StudentsService);
    lists = module.get(EnrollmentsListsService);
    query = module.get(EnrollmentsQueryService);
    compat = module.get(StudentEnrollmentsCompatService);
  });

  describe('GET /students', () => {
    it('a class teacher lists only the students of the section they lead', async () => {
      await expect(studentIds(classTeacher1)).resolves.toEqual(['s1-class']);
    });

    it('a timetable-only teacher lists only students of a current timetabled section', async () => {
      await expect(studentIds(timetableTeacher1)).resolves.toEqual([
        's1-timetable',
      ]);
    });

    it('two teachers of two schools each see only their own school and class', async () => {
      await expect(studentIds(classTeacher2)).resolves.toEqual(['s2-class']);
    });

    it('a teacher who teaches nobody lists nothing', async () => {
      await expect(studentIds(idleTeacher1)).resolves.toEqual([]);
    });

    it('a teacher with no staff row lists nothing', async () => {
      await expect(
        studentIds(reader('u-nobody', rows(['teacher', S1]))),
      ).resolves.toEqual([]);
    });

    it('a teacher row for school 2 does not borrow the staff row of school 1', async () => {
      await expect(
        studentIds(reader('u-class-teacher-1', rows(['teacher', S2]))),
      ).resolves.toEqual([]);
    });

    it('the name search composes with the teaching predicate instead of replacing it', async () => {
      const page = await studentsSvc.findAll({
        userId: classTeacher1.userId,
        organizationScope: classTeacher1.organizationScope,
        authorizedRoleRows: classTeacher1.authorizedRoleRows,
        classId: undefined,
        status: 'active',
      });
      expect(ids(page.data as Row[])).toEqual(['s1-class']);
      expect(page.meta.total).toBe(1);
    });

    it('school-wide roles keep school scope; a tenant-wide one keeps the tenant', async () => {
      await expect(studentIds(admin1)).resolves.toHaveLength(6);
      await expect(studentIds(tenantAdmin)).resolves.toHaveLength(8);
    });

    it('admin of school 1 + teacher of school 2 sees school 1 in full, school 2 only taught', async () => {
      const seen = await studentIds(adminOneTeacherTwo);
      expect(seen).toEqual(
        [
          ...students.filter((s) => s.organization_id === S1).map((s) => s.id),
          's2-class',
        ].sort(),
      );
      expect(seen).not.toContain('s2-untaught');
    });
  });

  describe('GET /students/count and /students/stats', () => {
    it('count covers only taught students', async () => {
      await expect(
        studentsSvc.countStudents(classTeacher1.userId, classTeacher1),
      ).resolves.toEqual({ count: 1 });
      await expect(
        studentsSvc.countStudents(idleTeacher1.userId, idleTeacher1),
      ).resolves.toEqual({ count: 0 });
      await expect(
        studentsSvc.countStudents(
          classTeacher2.userId,
          classTeacher2,
          'active',
        ),
      ).resolves.toEqual({ count: 1 });
      await expect(
        studentsSvc.countStudents(admin1.userId, admin1),
      ).resolves.toEqual({ count: 6 });
    });

    it('stats cover only taught students', async () => {
      await expect(
        studentsSvc.getStats(classTeacher1.userId, classTeacher1),
      ).resolves.toMatchObject({ total: 1, active: 1, suspended: 0 });
      await expect(
        studentsSvc.getStats(timetableTeacher1.userId, timetableTeacher1),
      ).resolves.toMatchObject({ total: 1 });
      await expect(
        studentsSvc.getStats(idleTeacher1.userId, idleTeacher1),
      ).resolves.toMatchObject({ total: 0, active: 0 });
      await expect(
        studentsSvc.getStats(tenantAdmin.userId, tenantAdmin),
      ).resolves.toMatchObject({ total: 8 });
    });
  });

  describe('GET /enrollments, /enrollments/stats, /student-enrollments', () => {
    it('lists only the enrolments of taught students', async () => {
      await expect(enrollmentStudents(classTeacher1)).resolves.toEqual([
        's1-class',
      ]);
      await expect(enrollmentStudents(timetableTeacher1)).resolves.toEqual([
        's1-timetable',
      ]);
      await expect(enrollmentStudents(classTeacher2)).resolves.toEqual([
        's2-class',
      ]);
      await expect(enrollmentStudents(idleTeacher1)).resolves.toEqual([]);
    });

    it('reports meta.total over taught students only', async () => {
      const total = async (r: StudentListReader) =>
        (await lists.findAll(A, r, { limit: 100 })).meta.total;
      await expect(total(classTeacher1)).resolves.toBe(1);
      await expect(total(timetableTeacher1)).resolves.toBe(1);
      await expect(total(idleTeacher1)).resolves.toBe(0);
    });

    it('reports totals over taught students only', async () => {
      await expect(query.getStats(A, classTeacher1)).resolves.toEqual({
        total: 1,
        active: 1,
        withdrawn: 0,
      });
      await expect(query.getStats(A, timetableTeacher1)).resolves.toEqual({
        total: 1,
        active: 1,
        withdrawn: 0,
      });
      await expect(query.getStats(A, classTeacher2)).resolves.toEqual({
        total: 1,
        active: 1,
        withdrawn: 0,
      });
      await expect(query.getStats(A, idleTeacher1)).resolves.toEqual({
        total: 0,
        active: 0,
        withdrawn: 0,
      });
      await expect(query.getStats(A, tenantAdmin)).resolves.toMatchObject({
        total: 8,
      });
    });

    it('the flat /student-enrollments list is narrowed the same way', async () => {
      await expect(compat.list(A, classTeacher1)).resolves.toHaveLength(1);
      await expect(compat.list(A, idleTeacher1)).resolves.toEqual([]);
      await expect(compat.list(A, admin1)).resolves.toHaveLength(6);
    });
  });

  describe('studentListScopeWhere', () => {
    it('adds no staff lookup for a principal with no teacher row', async () => {
      await expect(
        studentListScopeWhere(prisma as never, A, admin1),
      ).resolves.toEqual({ organization_id: { in: [S1] } });
      expect(
        (prisma.staff as { findFirst: jest.Mock }).findFirst,
      ).not.toHaveBeenCalled();
    });

    it('fails closed with no role rows and no scope', async () => {
      await expect(
        studentListScopeWhere(prisma as never, A, { userId: 'u' }),
      ).resolves.toEqual({ organization_id: { in: [] } });
    });
  });
});
