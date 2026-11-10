import { Test } from '@nestjs/testing';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { StudentsController } from '../students/students.controller';
import { ListStudentsQueryDto } from '../students/dto/list-students-query.dto';
import { StudentCountQueryDto } from '../students/dto/students-read-queries.dto';
import { EnrollmentsController } from '../enrollments/enrollments.controller';
import { EnrollmentsService } from '../enrollments/enrollments.service';
import { StudentEnrollmentsCompatController } from '../enrollments/student-enrollments-compat.controller';
import { StudentSchoolScopeGuard } from './guards/school-scoped-resource.guards';
import { ParentChildGuard } from './guards/parent-child.guard';
import { ListEnrollmentsQueryDto } from '../enrollments/dto/list-enrollments-query.dto';
import {
  EnrollmentStatsQueryDto,
  StudentEnrollmentsCompatQueryDto,
} from '../enrollments/dto/enrollment-read-queries.dto';
import { EnrollmentsMutationsService } from '../enrollments/enrollments-mutations.service';
import { EnrollmentsBulkService } from '../enrollments/enrollments-bulk.service';
import { EnrollmentsPromotionsService } from '../enrollments/enrollments-promotions.service';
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
const B = 'tenant-b';
const S1 = 'school-1';
const S2 = 'school-2';
const year = (is_current: boolean, tenant_id = A) => ({
  tenant_id,
  is_current,
});
interface TimetableOptions {
  current?: boolean;
  active?: boolean;
  tenant?: string;
  yearTenant?: string;
}
const timetable = (organization_id: string, o: TimetableOptions = {}) => ({
  tenant_id: o.tenant ?? A,
  organization_id,
  is_active: o.active ?? true,
  academic_years: year(o.current ?? true, o.yearTenant ?? A),
});
const entry = (teacher_id: string, timetables: Row, tenant_id = A) => ({
  tenant_id,
  teacher_id,
  timetables,
});

const staff: Row[] = [
  { id: 'st-1', user_id: 'u-class-teacher-1', organization_id: S1 },
  { id: 'st-3', user_id: 'u-timetable-teacher-1', organization_id: S1 },
  { id: 'st-0', user_id: 'u-idle-teacher-1', organization_id: S1 },
  { id: 'st-2', user_id: 'u-class-teacher-2', organization_id: S2 },
  // One person on the staff of both schools, leading a section in each.
  { id: 'st-6', user_id: 'u-two-school', organization_id: S1 },
  { id: 'st-7', user_id: 'u-two-school', organization_id: S2 },
  // Hostile: each differs from a live staff row in exactly ONE predicate.
  {
    id: 'st-g',
    user_id: 'u-gone',
    organization_id: S1,
    deleted_at: new Date(),
  },
  { id: 'st-b', user_id: 'u-staff-b', organization_id: S1, tenant_id: B },
].map((row) => ({ tenant_id: A, deleted_at: null, ...row }));

const section = (
  id: string,
  class_teacher_id: string | null,
  entries: Row[] = [],
  class_id = `class-of-${id}`,
  tenant_id = A,
  academic_years: Row = year(true),
) => ({
  id,
  tenant_id,
  academic_years,
  class_id,
  class_teacher_id,
  timetable_entries: entries,
});
const sections = {
  one: section('sec-1', 'st-1', [], 'class-a'),
  oneB: section('sec-1b', null, [entry('st-3', timetable(S1))], 'class-b'),
  // A stale timetable of a closed year assigns st-3 to sec-1c: grants nothing.
  oneStale: section('sec-1c', null, [
    entry('st-3', timetable(S1, { current: false })),
  ]),
  // Same class as `one`, but a section nobody here teaches.
  oneOther: section('sec-1x', null, [], 'class-a'),
  // Hostile: each differs from a real teaching row in exactly ONE predicate.
  oneInactiveTt: section('sec-1d', null, [
    entry('st-3', timetable(S1, { active: false })),
  ]),
  oneForeignTt: section('sec-1e', null, [entry('st-3', timetable(S2))]),
  oneEntryB: section('sec-1f', null, [entry('st-3', timetable(S1), B)]),
  oneTtB: section('sec-1g', null, [
    entry('st-3', timetable(S1, { tenant: B })),
  ]),
  oneYearB: section('sec-1h', null, [
    entry('st-3', timetable(S1, { yearTenant: B })),
  ]),
  oneSecB: section('sec-1i', 'st-1', [], 'class-a', B),
  // The enrolment is in the current year, but the section itself belongs to a
  // closed year: the teacher leads it and still teaches nobody in it.
  oneSecClosedYear: section('sec-1y', 'st-1', [], 'class-a', A, year(false)),
  twoSchoolS1: section('sec-1m', 'st-6'),
  twoSchoolS2: section('sec-2m', 'st-7'),
  oneGoneStaff: section('sec-1j', 'st-g'),
  oneStaffB: section('sec-1k', 'st-b'),
  two: section('sec-2', 'st-2'),
  twoOther: section('sec-2x', null),
  // A school-2 student in a section the school-1 class teacher leads.
  twoLedByS1: section('sec-2s', 'st-1'),
  // A school-2 student in a section the school-1 timetable teacher holds
  // through a school-1 timetable.
  twoViaS1Tt: section('sec-2t', null, [entry('st-3', timetable(S1))]),
};

interface EnrolOptions {
  status?: string;
  current?: boolean;
  deleted?: Date | null;
  tenant?: string;
  yearTenant?: string;
}
const enrol = (
  class_sections: ReturnType<typeof section>,
  o: EnrolOptions = {},
) => {
  const current = o.current ?? true;
  return {
    tenant_id: o.tenant ?? A,
    deleted_at: o.deleted ?? null,
    status: o.status ?? 'enrolled',
    academic_years: year(current, o.yearTenant ?? A),
    academic_year_id: current ? 'year-now' : 'year-old',
    class_section_id: class_sections.id,
    class_sections,
  };
};

type StudentSpec = [
  id: string,
  organization: string,
  enrolments: ReturnType<typeof enrol>[],
  extra?: Row,
];
const studentSpecs: StudentSpec[] = [
  ['s1-class', S1, [enrol(sections.one)], { first_name: 'Zed' }],
  ['s1-susp-class', S1, [enrol(sections.one)], { current_status: 'suspended' }],
  [
    's1-grad-class',
    S1,
    [enrol(sections.one)],
    { current_status: 'graduated', created_at: new Date('2020-01-01') },
  ],
  ['s1-timetable', S1, [enrol(sections.oneB)]],
  ['s1-stale-timetable', S1, [enrol(sections.oneStale)]],
  ['s1-untaught', S1, [enrol(sections.oneOther)], { first_name: 'Zed' }],
  [
    's1-susp-untaught',
    S1,
    [enrol(sections.oneOther)],
    { current_status: 'suspended' },
  ],
  ['s1-withdrawn', S1, [enrol(sections.one, { status: 'withdrawn' })]],
  ['s1-last-year', S1, [enrol(sections.one, { current: false })]],
  ['s1-deleted-enrolment', S1, [enrol(sections.one, { deleted: new Date() })]],
  ['s1-enrolment-tenant-b', S1, [enrol(sections.one, { tenant: B })]],
  ['s1-enrolment-year-b', S1, [enrol(sections.one, { yearTenant: B })]],
  ['s1-inactive-timetable', S1, [enrol(sections.oneInactiveTt)]],
  ['s1-timetable-of-s2', S1, [enrol(sections.oneForeignTt)]],
  ['s1-entry-tenant-b', S1, [enrol(sections.oneEntryB)]],
  ['s1-timetable-tenant-b', S1, [enrol(sections.oneTtB)]],
  ['s1-timetable-year-b', S1, [enrol(sections.oneYearB)]],
  ['s1-section-tenant-b', S1, [enrol(sections.oneSecB)]],
  ['s1-section-closed-year', S1, [enrol(sections.oneSecClosedYear)]],
  ['s1-two-school', S1, [enrol(sections.twoSchoolS1)]],
  ['s2-two-school', S2, [enrol(sections.twoSchoolS2)]],
  ['s1-gone-staff', S1, [enrol(sections.oneGoneStaff)]],
  ['s1-staff-tenant-b', S1, [enrol(sections.oneStaffB)]],
  ['s2-class', S2, [enrol(sections.two)]],
  ['s2-untaught', S2, [enrol(sections.twoOther)]],
  ['s2-in-s1-class-section', S2, [enrol(sections.twoLedByS1)]],
  ['s2-in-s1-timetable-section', S2, [enrol(sections.twoViaS1Tt)]],
  ['sb-class', S1, [enrol(sections.oneSecB, { tenant: B })], { tenant_id: B }],
];

const students: Row[] = studentSpecs.map(
  ([id, organization_id, student_enrollments, extra]) => ({
    id,
    tenant_id: A,
    organization_id,
    first_name: 'Pat',
    last_name: 'Doe',
    admission_number: `adm-${id}`,
    current_status: 'active',
    deleted_at: null,
    created_at: new Date(),
    updated_at: new Date(),
    student_enrollments,
    ...extra,
  }),
);

const enrollments: Row[] = students.flatMap((student) =>
  (student.student_enrollments as Row[]).map((row, index) => ({
    ...row,
    id: `e-${String(student.id)}-${index}`,
    student_id: student.id,
    created_at: new Date(),
    students: student,
  })),
);

/** Rewrites `contains` name-search clauses (not modelled by the fake) into id sets. */
function resolveSearch(where: Row): Row {
  if (!Array.isArray(where.OR)) return where;
  return {
    ...where,
    OR: (where.OR as Row[]).map((clause) => {
      const [field, cond] = Object.entries(clause)[0] ?? [];
      const needle = (cond as { contains?: string } | undefined)?.contains;
      if (!field || needle === undefined) return clause;
      return {
        id: {
          in: students
            .filter((s) =>
              String(s[field]).toLowerCase().includes(needle.toLowerCase()),
            )
            .map((s) => s.id),
        },
      };
    }),
  };
}

const liveEnrolments = (list: Row[]) =>
  enrollments.filter(
    (e) =>
      e.tenant_id === A &&
      e.deleted_at === null &&
      list.some((student) => student.id === e.student_id),
  );
const sameTenant = (row: Row) => row.tenant_id === A;
const tenantAStudents = (organization?: string) =>
  students
    .filter(sameTenant)
    .filter((s) => !organization || s.organization_id === organization);

type TenantReader = StudentListReader & { tenantId: string };
const rows = (...r: [string, string | null][]): ActorRoleRow[] =>
  r.map(([role, organization_id]) => ({ role, organization_id }));
const reader = (
  userId: string,
  authorizedRoleRows: ActorRoleRow[],
): TenantReader => ({
  userId,
  tenantId: A,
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

/** The four counts + inactive, derived from the fixtures themselves. */
const statsOf = (list: Row[]) => {
  const count = (status: string) =>
    list.filter((s) => s.current_status === status).length;
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  return {
    total: list.length,
    active: count('active'),
    suspended: count('suspended'),
    newThisMonth: list.filter((s) => (s.created_at as Date) >= monthStart)
      .length,
    inactive: list.length - count('active') - count('suspended'),
  };
};

const ids = (list: Row[]) => list.map((row) => row.id).sort();

describe('teacher lists and aggregates cover only taught students (INV-TENANCY-013)', () => {
  let studentsSvc: StudentsService;
  let lists: EnrollmentsListsService;
  let query: EnrollmentsQueryService;
  let compat: StudentEnrollmentsCompatService;
  let prisma: Record<string, unknown>;
  let studentsCtrl: StudentsController;
  let enrollmentsCtrl: EnrollmentsController;
  let compatCtrl: StudentEnrollmentsCompatController;

  const studentIds = async (r: TenantReader) =>
    ids(
      (
        await studentsSvc.findAll({
          userId: r.userId,
          tenantId: r.tenantId,
          organizationScope: r.organizationScope,
          authorizedRoleRows: r.authorizedRoleRows,
          limit: 100,
        })
      ).data as Row[],
    );
  const enrollmentStudents = async (r: TenantReader) =>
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
        students.filter((row) => matches(row, resolveSearch(where))),
      ),
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          students.find((row) => matches(row, resolveSearch(where))) ?? null,
      ),
      count: jest.fn(
        async ({ where }: { where: Row }) =>
          students.filter((row) => matches(row, resolveSearch(where))).length,
      ),
    };
    // US-52.1: the list snapshot reads its as-of instant from the same tx.
    const asOfQueryRaw = jest.fn(async () => [
      { now: new Date('2026-11-10T08:00:00.000Z') },
    ]);
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: A }) },
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      staff: {
        findMany: jest.fn(async ({ where }: { where: Row }) =>
          staff.filter((row) => matches(row, where)),
        ),
      },
      students: studentFake,
      $queryRaw: asOfQueryRaw,
      // The snapshot tx is the same client (every delegate, plus the as-of query).
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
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
      controllers: [
        StudentsController,
        EnrollmentsController,
        StudentEnrollmentsCompatController,
      ],
      providers: [
        EnrollmentsService,
        { provide: EnrollmentsMutationsService, useValue: {} },
        { provide: EnrollmentsBulkService, useValue: {} },
        { provide: EnrollmentsPromotionsService, useValue: {} },
        StudentsService,
        StudentsCoreService,
        StudentsProfileService,
        EnrollmentsListsService,
        EnrollmentsQueryService,
        StudentEnrollmentsCompatService,
        { provide: StudentsMutationsService, useValue: {} },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(StudentSchoolScopeGuard)
      .useValue({ canActivate: () => true })
      .compile();
    studentsCtrl = module.get(StudentsController);
    enrollmentsCtrl = module.get(EnrollmentsController);
    compatCtrl = module.get(StudentEnrollmentsCompatController);
    studentsSvc = module.get(StudentsService);
    lists = module.get(EnrollmentsListsService);
    query = module.get(EnrollmentsQueryService);
    compat = module.get(StudentEnrollmentsCompatService);
  });

  const TAUGHT_BY_CLASS_TEACHER_1 = [
    's1-class',
    's1-grad-class',
    's1-susp-class',
  ];

  describe('GET /students', () => {
    it('a class teacher lists only the students of the section they lead', async () => {
      await expect(studentIds(classTeacher1)).resolves.toEqual(
        TAUGHT_BY_CLASS_TEACHER_1,
      );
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

    it('the name search narrows within the teaching predicate instead of replacing it', async () => {
      // Two students are named Zed: one taught by st-1, one not.
      const page = await studentsSvc.findAll({
        userId: classTeacher1.userId,
        tenantId: classTeacher1.tenantId,
        organizationScope: classTeacher1.organizationScope,
        authorizedRoleRows: classTeacher1.authorizedRoleRows,
        search: 'zed',
      });
      expect(ids(page.data as Row[])).toEqual(['s1-class']);
      expect(page.meta.total).toBe(1);
      // A search matching only untaught students finds nothing.
      const none = await studentsSvc.findAll({
        userId: classTeacher1.userId,
        tenantId: classTeacher1.tenantId,
        organizationScope: classTeacher1.organizationScope,
        authorizedRoleRows: classTeacher1.authorizedRoleRows,
        search: 'adm-s1-untaught',
      });
      expect(none.data).toEqual([]);
      expect(none.meta.total).toBe(0);
    });

    it('a class filter narrows within the teaching predicate: same class, untaught section stays hidden', async () => {
      const inClass = (r: TenantReader, classId: string) =>
        studentsSvc
          .findAll({
            userId: r.userId,
            tenantId: r.tenantId,
            organizationScope: r.organizationScope,
            authorizedRoleRows: r.authorizedRoleRows,
            classId,
          })
          .then((page) => ids(page.data as Row[]));
      // class-a holds sec-1 (taught) and sec-1x (not taught by anyone here).
      await expect(inClass(classTeacher1, 'class-a')).resolves.toEqual([
        's1-class',
        's1-grad-class',
        's1-susp-class',
      ]);
      await expect(inClass(classTeacher1, 'class-b')).resolves.toEqual([]);
      await expect(inClass(timetableTeacher1, 'class-b')).resolves.toEqual([
        's1-timetable',
      ]);
      await expect(inClass(admin1, 'class-a')).resolves.toEqual(
        expect.arrayContaining(['s1-class', 's1-untaught', 's1-susp-untaught']),
      );
    });

    it('school-wide roles keep school scope; a tenant-wide one keeps the tenant', async () => {
      await expect(studentIds(admin1)).resolves.toEqual(
        ids(tenantAStudents(S1)),
      );
      await expect(studentIds(tenantAdmin)).resolves.toEqual(
        ids(tenantAStudents()),
      );
    });

    it('admin of school 1 + teacher of school 2 sees school 1 in full, school 2 only taught', async () => {
      const seen = await studentIds(adminOneTeacherTwo);
      expect(seen).toEqual([...ids(tenantAStudents(S1)), 's2-class'].sort());
      expect(seen).not.toContain('s2-untaught');
    });
  });

  describe('teaching predicate: every conjunct is load-bearing', () => {
    it.each([
      ['a soft-deleted enrolment', 's1-deleted-enrolment'],
      ['a withdrawn enrolment', 's1-withdrawn'],
      ['a closed-year enrolment', 's1-last-year'],
      ['a section of a closed year', 's1-section-closed-year'],
      ['an enrolment of another tenant', 's1-enrolment-tenant-b'],
      ["an enrolment in another tenant's year", 's1-enrolment-year-b'],
      ['a section of another tenant', 's1-section-tenant-b'],
      [
        'a school-2 student in a section the teacher leads',
        's2-in-s1-class-section',
      ],
      ['a student of another tenant', 'sb-class'],
    ])('class teacher does not list %s', async (_name, id) => {
      expect(await studentIds(classTeacher1)).not.toContain(id);
    });

    it.each([
      ['a closed-year timetable', 's1-stale-timetable'],
      ['an inactive timetable', 's1-inactive-timetable'],
      ['a timetable of another school', 's1-timetable-of-s2'],
      ['a timetable entry of another tenant', 's1-entry-tenant-b'],
      ['a timetable of another tenant', 's1-timetable-tenant-b'],
      ["a timetable in another tenant's year", 's1-timetable-year-b'],
      [
        'a school-2 student in a school-1 timetabled section',
        's2-in-s1-timetable-section',
      ],
    ])('timetable teacher does not list %s', async (_name, id) => {
      expect(await studentIds(timetableTeacher1)).not.toContain(id);
    });
  });

  describe('GET /students/count and /students/stats', () => {
    it('count covers only taught students', async () => {
      await expect(
        studentsSvc.countStudents(classTeacher1.userId, classTeacher1),
      ).resolves.toEqual({ count: 3 });
      await expect(
        studentsSvc.countStudents(
          classTeacher1.userId,
          classTeacher1,
          'suspended',
        ),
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
      ).resolves.toEqual({ count: tenantAStudents(S1).length });
    });

    it('stats cover only taught students, in every one of the four counts', async () => {
      // Taught by st-1: one active, one suspended, one graduated (created in
      // 2020). The untaught section holds an active and a suspended student,
      // created this month, so a count that lost the scope would be larger.
      await expect(
        studentsSvc.getStats(classTeacher1.userId, classTeacher1),
      ).resolves.toEqual({
        total: 3,
        active: 1,
        suspended: 1,
        newThisMonth: 2,
        inactive: 1,
      });
      await expect(
        studentsSvc.getStats(timetableTeacher1.userId, timetableTeacher1),
      ).resolves.toEqual({
        total: 1,
        active: 1,
        suspended: 0,
        newThisMonth: 1,
        inactive: 0,
      });
      await expect(
        studentsSvc.getStats(idleTeacher1.userId, idleTeacher1),
      ).resolves.toEqual({
        total: 0,
        active: 0,
        suspended: 0,
        newThisMonth: 0,
        inactive: 0,
      });
      await expect(
        studentsSvc.getStats(tenantAdmin.userId, tenantAdmin),
      ).resolves.toEqual(statsOf(tenantAStudents()));
      await expect(
        studentsSvc.getStats(admin1.userId, admin1),
      ).resolves.toEqual(statsOf(tenantAStudents(S1)));
    });
  });

  describe('GET /enrollments, /enrollments/stats, /student-enrollments', () => {
    it('lists only the enrolments of taught students', async () => {
      await expect(enrollmentStudents(classTeacher1)).resolves.toEqual(
        TAUGHT_BY_CLASS_TEACHER_1,
      );
      await expect(enrollmentStudents(timetableTeacher1)).resolves.toEqual([
        's1-timetable',
      ]);
      await expect(enrollmentStudents(classTeacher2)).resolves.toEqual([
        's2-class',
      ]);
      await expect(enrollmentStudents(idleTeacher1)).resolves.toEqual([]);
    });

    it('reports meta.total over taught students only', async () => {
      const total = async (r: TenantReader) =>
        (await lists.findAll(A, r, { limit: 100 })).meta.total;
      await expect(total(classTeacher1)).resolves.toBe(3);
      await expect(total(timetableTeacher1)).resolves.toBe(1);
      await expect(total(idleTeacher1)).resolves.toBe(0);
    });

    it('reports totals over taught students only', async () => {
      await expect(query.getStats(A, classTeacher1)).resolves.toEqual({
        total: 3,
        active: 3,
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
      const live = liveEnrolments(tenantAStudents());
      await expect(query.getStats(A, tenantAdmin)).resolves.toEqual({
        total: live.length,
        active: live.filter((e) => e.status === 'enrolled').length,
        withdrawn: live.filter((e) => e.status === 'withdrawn').length,
      });
    });

    it('the flat /student-enrollments list is narrowed the same way (exact sets)', async () => {
      const flat = async (r: TenantReader) =>
        ((await compat.list(A, r)) as Row[])
          .map((row) => row.student_id)
          .sort();
      await expect(flat(classTeacher1)).resolves.toEqual(
        TAUGHT_BY_CLASS_TEACHER_1,
      );
      await expect(flat(timetableTeacher1)).resolves.toEqual(['s1-timetable']);
      await expect(flat(classTeacher2)).resolves.toEqual(['s2-class']);
      await expect(flat(idleTeacher1)).resolves.toEqual([]);
      const adminRows = (await compat.list(A, admin1)) as Row[];
      expect(ids(adminRows)).toEqual(ids(liveEnrolments(tenantAStudents(S1))));
    });
  });

  describe('which role and staff rows grant a teaching scope', () => {
    it('a class_teacher role row is teacher-bound: it lists only taught students', async () => {
      await expect(
        studentIds(reader('u-class-teacher-1', rows(['class_teacher', S1]))),
      ).resolves.toEqual(TAUGHT_BY_CLASS_TEACHER_1);
    });

    it('a teacher role row with a null school covers the staff row of any school, and still only taught students', async () => {
      await expect(
        studentIds(reader('u-class-teacher-1', rows(['teacher', null]))),
      ).resolves.toEqual(TAUGHT_BY_CLASS_TEACHER_1);
      await expect(
        studentIds(reader('u-two-school', rows(['teacher', null]))),
      ).resolves.toEqual(['s1-two-school', 's2-two-school']);
    });

    it('a teacher on the staff of two schools is scoped per role row, not by whichever staff row is found first', async () => {
      await expect(
        studentIds(reader('u-two-school', rows(['teacher', S1]))),
      ).resolves.toEqual(['s1-two-school']);
      await expect(
        studentIds(reader('u-two-school', rows(['teacher', S2]))),
      ).resolves.toEqual(['s2-two-school']);
      await expect(
        studentIds(
          reader('u-two-school', rows(['teacher', S1], ['teacher', S2])),
        ),
      ).resolves.toEqual(['s1-two-school', 's2-two-school']);
    });

    it('a soft-deleted staff row teaches nothing', async () => {
      await expect(
        studentIds(reader('u-gone', rows(['teacher', S1]))),
      ).resolves.toEqual([]);
    });

    it('a staff row of another tenant teaches nothing', async () => {
      await expect(
        studentIds(reader('u-staff-b', rows(['teacher', S1]))),
      ).resolves.toEqual([]);
    });

    it('the staff lookup is made in the caller tenant, for live rows only', async () => {
      await studentIds(classTeacher1);
      expect(
        (prisma.staff as { findMany: jest.Mock }).findMany.mock.calls[0][0]
          .where,
      ).toEqual({
        user_id: 'u-class-teacher-1',
        tenant_id: A,
        deleted_at: null,
      });
    });

    it('a parent/student row beside a teacher row donates no school-wide scope', async () => {
      await expect(
        studentIds(
          reader('u-class-teacher-1', rows(['teacher', S1], ['parent', null])),
        ),
      ).resolves.toEqual(TAUGHT_BY_CLASS_TEACHER_1);
      await expect(
        studentIds(
          reader('u-class-teacher-1', rows(['teacher', S1], ['student', S1])),
        ),
      ).resolves.toEqual(TAUGHT_BY_CLASS_TEACHER_1);
    });

    it('a parent/student row alone lists nothing here (their route is the guardian one)', async () => {
      await expect(
        studentIds(reader('u-x', rows(['parent', S1]))),
      ).resolves.toEqual([]);
    });
  });

  describe('the request tenant must be the tenant the list runs in', () => {
    const asTenant = (tenantId: string) => ({ ...classTeacher1, tenantId });

    it('a list, count and stats whose request tenant differs from the profile tenant are refused', async () => {
      const other = asTenant(B);
      await expect(
        studentsSvc.findAll({ ...other, limit: 100 }),
      ).rejects.toThrow('User tenant not found');
      await expect(
        studentsSvc.countStudents(other.userId, other),
      ).rejects.toThrow('User tenant not found');
      await expect(studentsSvc.getStats(other.userId, other)).rejects.toThrow(
        'User tenant not found',
      );
    });

    it('the request tenant equal to the profile tenant runs the list', async () => {
      const same = asTenant(A);
      await expect(
        studentsSvc.countStudents(same.userId, same),
      ).resolves.toEqual({ count: 3 });
      const page = await studentsSvc.findAll({ ...same, limit: 100 });
      expect(ids(page.data as Row[])).toEqual(TAUGHT_BY_CLASS_TEACHER_1);
    });
  });

  /**
   * From the request: the routes read `req.authorizedRoleRows` (published by
   * RolesGuard). A controller that stopped forwarding it would fall back to the
   * school-wide scope and list the whole school for a teacher.
   */
  describe('from the request: the controllers hand the teacher rows to the scope', () => {
    const request = (r: TenantReader): RoleScopedRequest => ({
      user: { sub: r.userId, tenant_id: A },
      authorizedRoleRows: r.authorizedRoleRows,
      organizationScope: r.organizationScope,
    });
    const listQuery = Object.assign(new ListStudentsQueryDto(), { limit: 100 });
    const enrollmentQuery = Object.assign(new ListEnrollmentsQueryDto(), {
      limit: 100,
    });

    it('GET /students', async () => {
      const result = await studentsCtrl.findAll(
        request(classTeacher1),
        listQuery,
      );
      expect(ids(result.data as Row[])).toEqual(TAUGHT_BY_CLASS_TEACHER_1);
      expect(result.meta.total).toBe(3);
      const idle = await studentsCtrl.findAll(request(idleTeacher1), listQuery);
      expect(idle.data).toEqual([]);
    });

    it('GET /students/count', async () => {
      await expect(
        studentsCtrl.countStudents(
          request(classTeacher1),
          new StudentCountQueryDto(),
        ),
      ).resolves.toEqual({ count: 3 });
    });

    it('GET /students/stats', async () => {
      await expect(
        studentsCtrl.getStats(request(classTeacher1)),
      ).resolves.toEqual({
        total: 3,
        active: 1,
        suspended: 1,
        newThisMonth: 2,
        inactive: 1,
      });
    });

    it('GET /enrollments', async () => {
      const result = await enrollmentsCtrl.findAll(
        request(classTeacher1),
        enrollmentQuery,
      );
      expect(
        [
          ...new Set((result.data as Row[]).map((row) => row.student_id)),
        ].sort(),
      ).toEqual(TAUGHT_BY_CLASS_TEACHER_1);
      expect(result.meta.total).toBe(3);
    });

    it('GET /enrollments/stats', async () => {
      await expect(
        enrollmentsCtrl.getStats(
          request(classTeacher1),
          new EnrollmentStatsQueryDto(),
        ),
      ).resolves.toEqual({ total: 3, active: 3, withdrawn: 0 });
    });

    it('GET /student-enrollments', async () => {
      const result = (await compatCtrl.list(
        request(classTeacher1),
        new StudentEnrollmentsCompatQueryDto(),
      )) as Row[];
      expect(result.map((row) => row.student_id).sort()).toEqual(
        TAUGHT_BY_CLASS_TEACHER_1,
      );
    });
  });

  describe('studentListScopeWhere', () => {
    it('adds no staff lookup for a principal with no teacher row', async () => {
      await expect(
        studentListScopeWhere(prisma as never, A, admin1),
      ).resolves.toEqual({ organization_id: { in: [S1] } });
      expect(
        (prisma.staff as { findMany: jest.Mock }).findMany,
      ).not.toHaveBeenCalled();
    });

    it('fails closed with no role rows and no scope', async () => {
      await expect(
        studentListScopeWhere(prisma as never, A, { userId: 'u' }),
      ).resolves.toEqual({ organization_id: { in: [] } });
    });
  });
});
