import {
  ExecutionContext,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { asPrisma } from '../testing/in-memory-where';
import { matches, type Row } from '../testing/in-memory-where';
import {
  ClassSectionSchoolScopeGuard,
  EnrollmentSchoolScopeGuard,
  StudentSchoolScopeGuard,
  studentReadScopeWhere,
} from './school-scoped-resource.guards';

/**
 * INV-TENANCY-013. The fake evaluates the WHERE the guard actually sends, so a
 * missing predicate lets the sibling-school / cross-tenant row through.
 */
// SEC-049: retain readable fixture labels, but send UUIDs as real records do.
function fixtureId(value: string): string {
  if (!/^(stu|sec|enr)-/.test(value)) return value;
  const hex = createHash('sha256').update(value).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
function fixtureValue(value: unknown): unknown {
  if (typeof value === 'string') return fixtureId(value);
  if (Array.isArray(value)) return value.map(fixtureValue);
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => [key, fixtureValue(v)]),
    );
  }
  return value;
}
const table = (fixtures: Row[]) => {
  const rows = fixtures.map((row) =>
    Object.fromEntries(
      Object.entries(row).map(([key, value]) => [key, fixtureValue(value)]),
    ),
  );
  return {
    findFirst: jest.fn(
      async ({ where }: { where: Row }) =>
        rows.find((row) => matches(row, where)) ?? null,
    ),
    findMany: jest.fn(async ({ where }: { where: Row }) =>
      rows.filter((row) => matches(row, where)),
    ),
  };
};

const A = 'tenant-a';
const B = 'tenant-b';
const S1 = 'school-1';
const S2 = 'school-2';

// Query-string ids must be UUID-shaped to reach the database (see the guard).
const Q = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const Q_OWN = Q(1);
const Q_SIBLING = Q(2);
const Q_FOREIGN = Q(3);
const Q_TAUGHT = Q(4);
const Q_UNTAUGHT = Q(5);
const Q_DELETED = Q(6);
const Q_TWO_SECTIONS = Q(7);

const CURRENT_YEAR = { tenant_id: A, is_current: true };
const PAST_YEAR = { tenant_id: A, is_current: false };

const LIVE_TIMETABLE = {
  tenant_id: A,
  organization_id: S1,
  is_active: true,
  academic_years: CURRENT_YEAR,
};
// A timetable of a closed year: it must grant a teacher nothing.
const STALE_TIMETABLE = { ...LIVE_TIMETABLE, academic_years: PAST_YEAR };
const timetableEntries: Record<string, Row[]> = {
  'sec-timetabled': [
    { tenant_id: A, teacher_id: 'staff-1', timetables: LIVE_TIMETABLE },
  ],
  'sec-stale-timetable': [
    { tenant_id: A, teacher_id: 'staff-1', timetables: STALE_TIMETABLE },
  ],
};
// [student, section, class teacher of the section, enrolled in the current year]
const TEACHING: [string, string, string, boolean][] = [
  ['stu-taught', 'sec-own', 'staff-1', true],
  ['stu-timetable', 'sec-timetabled', 'staff-other', true],
  ['stu-untaught', 'sec-other', 'staff-other', true],
  ['stu-lastyear', 'sec-own', 'staff-1', false],
  [Q_TAUGHT, 'sec-own', 'staff-1', true],
  [Q_UNTAUGHT, 'sec-other', 'staff-other', true],
  // Two live sections in the current year: an elective that is not the
  // teacher's and a core section that is.
  [Q_TWO_SECTIONS, 'sec-other', 'staff-other', true],
  [Q_TWO_SECTIONS, 'sec-own', 'staff-1', true],
];
/** The `student_enrollments` relation of a student, as the teaching predicate reads it. */
const enrolmentsOf = (student: string): Row[] =>
  TEACHING.filter(([id]) => id === student).map(
    ([, section, classTeacher, current]) => ({
      tenant_id: A,
      deleted_at: null,
      status: 'enrolled',
      academic_years: { tenant_id: A, is_current: current },
      class_sections: {
        id: section,
        tenant_id: A,
        academic_years: { tenant_id: A, is_current: current },
        class_teacher_id: classTeacher,
        timetable_entries: timetableEntries[section] ?? [],
      },
    }),
  );

const prisma = asPrisma({
  students: table(
    [
      { id: 'stu-s1', tenant_id: A, organization_id: S1 },
      { id: 'stu-s2', tenant_id: A, organization_id: S2 },
      { id: 'stu-b', tenant_id: B, organization_id: 'school-b' },
      { id: 'stu-taught', tenant_id: A, organization_id: S1 },
      { id: 'stu-timetable', tenant_id: A, organization_id: S1 },
      { id: 'stu-untaught', tenant_id: A, organization_id: S1 },
      { id: 'stu-lastyear', tenant_id: A, organization_id: S1 },
      { id: 'stu-noenrol', tenant_id: A, organization_id: S1 },
      { id: Q_OWN, tenant_id: A, organization_id: S1 },
      { id: Q_SIBLING, tenant_id: A, organization_id: S2 },
      { id: Q_FOREIGN, tenant_id: B, organization_id: 'school-b' },
      { id: Q_TAUGHT, tenant_id: A, organization_id: S1 },
      { id: Q_UNTAUGHT, tenant_id: A, organization_id: S1 },
      { id: Q_TWO_SECTIONS, tenant_id: A, organization_id: S1 },
    ]
      .map((row) => ({
        ...row,
        deleted_at: null,
        student_enrollments: enrolmentsOf(row.id),
      }))
      .concat([
        // Soft-deleted student of the caller's own school.
        {
          id: Q_DELETED,
          tenant_id: A,
          organization_id: S1,
          deleted_at: new Date('2026-01-01') as never,
        },
      ]),
  ),
  staff: table(
    [
      { id: 'staff-1', user_id: 't1', tenant_id: A, organization_id: S1 },
      { id: 'staff-s2', user_id: 't-s2', tenant_id: A, organization_id: S2 },
    ].map((row) => ({ ...row, deleted_at: null })),
  ),
  timetable_entries: table(
    Object.entries(timetableEntries).flatMap(([class_section_id, entries]) =>
      entries.map((entry) => ({ ...entry, class_section_id })),
    ),
  ),
  class_sections: table([
    {
      id: 'sec-s1',
      tenant_id: A,
      classes: { tenant_id: A, organization_id: S1 },
    },
    {
      id: 'sec-s2',
      tenant_id: A,
      classes: { tenant_id: A, organization_id: S2 },
    },
    // A section attached to no class: it belongs to no school.
    { id: 'sec-classless', tenant_id: A, classes: null },
    {
      id: 'sec-b',
      tenant_id: B,
      classes: { tenant_id: B, organization_id: 'school-b' },
    },
    // Roster-read relationship fixtures (finding 9).
    {
      id: 'sec-own',
      tenant_id: A,
      class_teacher_id: 'staff-1',
      classes: { tenant_id: A, organization_id: S1 },
      academic_years: CURRENT_YEAR,
    },
    // Permanent class_teacher_id on a section of a closed year.
    {
      id: 'sec-past-year',
      tenant_id: A,
      class_teacher_id: 'staff-1',
      classes: { tenant_id: A, organization_id: S1 },
      academic_years: PAST_YEAR,
    },
    // Section that belongs to no academic year at all.
    {
      id: 'sec-no-year',
      tenant_id: A,
      class_teacher_id: 'staff-1',
      classes: { tenant_id: A, organization_id: S1 },
      academic_years: null,
    },
    {
      id: 'sec-stale-timetable',
      tenant_id: A,
      class_teacher_id: 'staff-other',
      classes: { tenant_id: A, organization_id: S1 },
      academic_years: CURRENT_YEAR,
    },
    {
      id: 'sec-timetabled',
      tenant_id: A,
      class_teacher_id: 'staff-other',
      classes: { tenant_id: A, organization_id: S1 },
      academic_years: CURRENT_YEAR,
    },
    {
      id: 'sec-other',
      tenant_id: A,
      class_teacher_id: 'staff-other',
      classes: { tenant_id: A, organization_id: S1 },
      academic_years: CURRENT_YEAR,
    },
  ]),
  student_enrollments: table([
    {
      id: 'enr-s1',
      tenant_id: A,
      students: { tenant_id: A, organization_id: S1 },
    },
    {
      id: 'enr-s2',
      tenant_id: A,
      students: { tenant_id: A, organization_id: S2 },
    },
    // Soft-deleted enrolment of a live student in the caller's own school.
    {
      id: 'enr-softdeleted',
      tenant_id: A,
      deleted_at: new Date('2026-01-01'),
      students: { tenant_id: A, organization_id: S1 },
    },
    // Legacy row whose own tenant disagrees with its student's tenant.
    {
      id: 'enr-mismatch',
      tenant_id: B,
      students: { tenant_id: A, organization_id: S1 },
    },
    {
      id: 'enr-b',
      tenant_id: B,
      students: { tenant_id: B, organization_id: 'school-b' },
    },
    // Enrolment of a soft-deleted student of the caller's own school.
    {
      id: 'enr-deleted',
      tenant_id: A,
      students: {
        id: 'stu-gone',
        tenant_id: A,
        organization_id: S1,
        deleted_at: new Date('2026-01-01'),
      },
    },
    ...TEACHING.map(([student, section, classTeacher, current]) => ({
      id: `enr-${String(student)}`,
      tenant_id: A,
      student_id: student,
      class_section_id: section,
      status: 'enrolled',
      deleted_at: null,
      class_sections: { class_teacher_id: classTeacher },
      academic_years: { tenant_id: A, is_current: current },
      students: { id: String(student), tenant_id: A, organization_id: S1 },
    })),
  ]),
});

const school1 = { tenantWide: false, organizationIds: [S1] };
function ctx(req: Row): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => req }),
  } as never;
}
function request(
  tenant: string,
  scope: { tenantWide: boolean; organizationIds: string[] } | undefined,
  params: Record<string, string>,
  roles: string[] = ['admin'],
  userId = 'u1',
  query: Record<string, unknown> = {},
): Row {
  // RolesGuard publishes one row per (role, school) that authorized the route.
  const schools = scope?.tenantWide ? [null] : (scope?.organizationIds ?? []);
  return {
    user: { sub: userId, tenant_id: tenant },
    organizationScope: scope,
    authorizedRoles: roles,
    authorizedRoleRows: roles.flatMap((role) =>
      schools.map((organization_id) => ({ role, organization_id })),
    ),
    params: Object.fromEntries(
      Object.entries(params).map(([key, value]) => [key, fixtureId(value)]),
    ),
    query,
  };
}

describe('school scoped resource guards (INV-TENANCY-013)', () => {
  const cases = [
    {
      name: 'StudentSchoolScopeGuard',
      guard: new StudentSchoolScopeGuard(prisma),
      param: 'id',
      own: 'stu-s1',
      sibling: 'stu-s2',
      foreign: 'stu-b',
    },
    {
      name: 'ClassSectionSchoolScopeGuard',
      guard: new ClassSectionSchoolScopeGuard(prisma),
      param: 'classSectionId',
      own: 'sec-s1',
      sibling: 'sec-s2',
      foreign: 'sec-b',
    },
    {
      name: 'EnrollmentSchoolScopeGuard',
      guard: new EnrollmentSchoolScopeGuard(prisma),
      param: 'id',
      own: 'enr-s1',
      sibling: 'enr-s2',
      foreign: 'enr-b',
    },
  ];

  describe.each(cases)('$name', ({ guard, param, own, sibling, foreign }) => {
    it('admits a resource of the principal school', async () => {
      await expect(
        guard.canActivate(ctx(request(A, school1, { [param]: own }))),
      ).resolves.toBe(true);
    });

    it('404s a sibling-school resource for a school-1 principal', async () => {
      await expect(
        guard.canActivate(ctx(request(A, school1, { [param]: sibling }))),
      ).rejects.toThrow(NotFoundException);
    });

    it('404s another tenant resource for a school-1 principal', async () => {
      await expect(
        guard.canActivate(ctx(request(A, school1, { [param]: foreign }))),
      ).rejects.toThrow(NotFoundException);
    });

    it('404s a cross-tenant principal asking for a tenant-A resource', async () => {
      const crossTenant = { tenantWide: false, organizationIds: ['school-b'] };
      await expect(
        guard.canActivate(ctx(request(B, crossTenant, { [param]: own }))),
      ).rejects.toThrow(NotFoundException);
    });

    it('admits a tenant-wide principal inside its own tenant only', async () => {
      const wide = { tenantWide: true, organizationIds: [] };
      await expect(
        guard.canActivate(ctx(request(A, wide, { [param]: sibling }))),
      ).resolves.toBe(true);
      await expect(
        guard.canActivate(ctx(request(A, wide, { [param]: foreign }))),
      ).rejects.toThrow(NotFoundException);
    });

    it('fails closed when the request carries no school scope', async () => {
      await expect(
        guard.canActivate(ctx(request(A, undefined, { [param]: own }))),
      ).rejects.toThrow(NotFoundException);
    });

    it('fails closed when the caller has no tenant', async () => {
      const req = request(A, school1, { [param]: own });
      req.user = { sub: 'u1' };
      await expect(guard.canActivate(ctx(req))).rejects.toThrow(
        NotFoundException,
      );
    });

    it('ignores routes that carry no id parameter', async () => {
      await expect(
        guard.canActivate(ctx(request(A, school1, {}))),
      ).resolves.toBe(true);
    });
  });

  it('EnrollmentSchoolScopeGuard proves the enrollment tenant itself', async () => {
    const guard = new EnrollmentSchoolScopeGuard(prisma);
    await expect(
      guard.canActivate(ctx(request(A, school1, { id: 'enr-mismatch' }))),
    ).rejects.toThrow(NotFoundException);
  });

  describe('query-only routes (GET /enrollments/check?studentId=)', () => {
    const guard = new StudentSchoolScopeGuard(prisma);
    const byQuery = (studentId: unknown, scope = school1, roles = ['admin']) =>
      ctx(request(A, scope, {}, roles, 'u1', { studentId }));

    it('admits a student of the principal school', async () => {
      await expect(guard.canActivate(byQuery(Q_OWN))).resolves.toBe(true);
    });

    it('404s a sibling-school student named only in the query string', async () => {
      await expect(guard.canActivate(byQuery(Q_SIBLING))).rejects.toThrow(
        NotFoundException,
      );
    });

    it('404s another tenant student named only in the query string', async () => {
      await expect(guard.canActivate(byQuery(Q_FOREIGN))).rejects.toThrow(
        NotFoundException,
      );
    });

    it('applies the teaching relationship to a teacher', async () => {
      const teacher = ['teacher'];
      const asT = (id: string) =>
        ctx(request(A, school1, {}, teacher, 't1', { studentId: id }));
      await expect(guard.canActivate(asT(Q_TAUGHT))).resolves.toBe(true);
      await expect(guard.canActivate(asT(Q_UNTAUGHT))).rejects.toThrow(
        NotFoundException,
      );
    });

    it('admits a teacher of ANY current-year section of the student', async () => {
      const asT = (id: string) =>
        ctx(request(A, school1, {}, ['teacher'], 't1', { studentId: id }));
      await expect(guard.canActivate(asT(Q_TWO_SECTIONS))).resolves.toBe(true);
    });

    it('404s a soft-deleted student of the principal school', async () => {
      await expect(guard.canActivate(byQuery(Q_DELETED))).rejects.toThrow(
        NotFoundException,
      );
    });

    it('leaves an absent studentId to the route validation', async () => {
      await expect(guard.canActivate(byQuery(undefined))).resolves.toBe(true);
    });

    it.each([['not-a-uuid'], [['a', 'b']], ['']])(
      'refuses a present but malformed studentId (%p) with 400 instead of admitting it',
      async (value) => {
        await expect(guard.canActivate(byQuery(value))).rejects.toThrow(
          BadRequestException,
        );
      },
    );
  });

  describe('teacher relationship (ADR-006 relationship grant)', () => {
    const guard = new StudentSchoolScopeGuard(prisma);
    const asTeacher = (id: string, scope = school1, userId = 't1') =>
      ctx(request(A, scope, { id }, ['teacher'], userId));

    it('admits the class teacher of the section the student is enrolled in', async () => {
      await expect(guard.canActivate(asTeacher('stu-taught'))).resolves.toBe(
        true,
      );
    });

    it('admits a teacher with a timetable assignment in the section', async () => {
      await expect(guard.canActivate(asTeacher('stu-timetable'))).resolves.toBe(
        true,
      );
    });

    it('404s a same-school student the teacher does not teach', async () => {
      await expect(
        guard.canActivate(asTeacher('stu-untaught')),
      ).rejects.toThrow(NotFoundException);
    });

    it('404s a student whose only enrolment is in a past academic year', async () => {
      await expect(
        guard.canActivate(asTeacher('stu-lastyear')),
      ).rejects.toThrow(NotFoundException);
    });

    it('404s a student with no enrolment at all', async () => {
      await expect(guard.canActivate(asTeacher('stu-noenrol'))).rejects.toThrow(
        NotFoundException,
      );
    });

    it('404s a teacher with no staff record in the school', async () => {
      await expect(
        guard.canActivate(asTeacher('stu-taught', school1, 'nobody')),
      ).rejects.toThrow(NotFoundException);
    });

    it.each(['admin', 'principal', 'deputy_principal'])(
      'a school-wide %s keeps school scope without a teaching link',
      async (role) => {
        const req = request(A, school1, { id: 'stu-untaught' }, [role]);
        await expect(guard.canActivate(ctx(req))).resolves.toBe(true);
      },
    );

    it('ADMIN@school-1 + TEACHER@school-2 gets no authority over school 2 from the admin row', async () => {
      const req = request(A, school1, { id: 'stu-s2' }, ['teacher']);
      req.organizationScope = { tenantWide: false, organizationIds: [S1, S2] };
      req.authorizedRoleRows = [
        { role: 'admin', organization_id: S1 },
        { role: 'teacher', organization_id: S2 },
      ];
      await expect(guard.canActivate(ctx(req))).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('roster reads by a teacher need a teaching relationship (finding 9)', () => {
    const sectionGuard = new ClassSectionSchoolScopeGuard(prisma);
    const enrollmentGuard = new EnrollmentSchoolScopeGuard(prisma);
    const section = (
      classSectionId: string,
      roles = ['teacher'],
      user = 't1',
    ) => ctx(request(A, school1, { classSectionId }, roles, user));
    const enrollment = (id: string, roles = ['teacher'], user = 't1') =>
      ctx(request(A, school1, { id }, roles, user));

    it('admits the class teacher of the section', async () => {
      await expect(sectionGuard.canActivate(section('sec-own'))).resolves.toBe(
        true,
      );
    });

    it('admits a teacher with a timetable assignment in the section', async () => {
      await expect(
        sectionGuard.canActivate(section('sec-timetabled')),
      ).resolves.toBe(true);
    });

    it('404s a same-school section the teacher does not teach', async () => {
      await expect(
        sectionGuard.canActivate(section('sec-other')),
      ).rejects.toThrow(NotFoundException);
    });

    it.each([
      [
        'a class teacher of a section of a closed academic year',
        'sec-past-year',
      ],
      ['a class teacher of a section with no academic year', 'sec-no-year'],
      [
        'a teacher whose only timetable is of a closed year',
        'sec-stale-timetable',
      ],
    ])('404s %s (is_current fail-closed, finding 10)', async (_label, id) => {
      await expect(sectionGuard.canActivate(section(id))).rejects.toThrow(
        NotFoundException,
      );
    });

    it('a school-wide admin still reads a section of a closed year', async () => {
      await expect(
        sectionGuard.canActivate(section('sec-past-year', ['admin'])),
      ).resolves.toBe(true);
    });

    it('404s a teacher with no staff record in the school', async () => {
      await expect(
        sectionGuard.canActivate(section('sec-own', ['teacher'], 'nobody')),
      ).rejects.toThrow(NotFoundException);
    });

    it.each(['admin', 'principal'])(
      'a school-wide %s reads any section of its school',
      async (role) => {
        await expect(
          sectionGuard.canActivate(section('sec-other', [role])),
        ).resolves.toBe(true);
      },
    );

    it('admits the enrollment of a student the teacher teaches', async () => {
      await expect(
        enrollmentGuard.canActivate(enrollment('enr-stu-taught')),
      ).resolves.toBe(true);
    });

    it('404s the enrollment of a same-school student the teacher does not teach', async () => {
      await expect(
        enrollmentGuard.canActivate(enrollment('enr-stu-untaught')),
      ).rejects.toThrow(NotFoundException);
    });

    it('a school-wide admin reads any enrollment of its school', async () => {
      await expect(
        enrollmentGuard.canActivate(enrollment('enr-stu-untaught', ['admin'])),
      ).resolves.toBe(true);
    });

    it('404s the enrollment of a soft-deleted student (finding 10)', async () => {
      await expect(
        enrollmentGuard.canActivate(enrollment('enr-deleted', ['admin'])),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('learner-only callers', () => {
    it('are decided by ParentChildGuard, not by school scope', async () => {
      const guard = new StudentSchoolScopeGuard(prisma);
      const req = request(A, school1, { id: 'stu-s2' }, ['parent']);
      await expect(guard.canActivate(ctx(req))).resolves.toBe(true);
      expect(
        studentReadScopeWhere({
          authorizedRoles: ['parent'],
          organizationScope: school1,
        }),
      ).toEqual({});
    });

    it('a mixed staff + parent session stays a staff session', async () => {
      const guard = new StudentSchoolScopeGuard(prisma);
      const req = request(A, school1, { id: 'stu-s2' }, ['parent', 'teacher']);
      await expect(guard.canActivate(ctx(req))).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});

describe('guards refuse a request with no identity (finding 12)', () => {
  const noSub = (params: Record<string, string>) => {
    const req = request(A, school1, params, ['teacher']);
    req.user = { tenant_id: A };
    return ctx(req);
  };

  it('StudentSchoolScopeGuard answers 401, not a query for user ""', async () => {
    await expect(
      new StudentSchoolScopeGuard(prisma).canActivate(
        noSub({ id: 'stu-taught' }),
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('ClassSectionSchoolScopeGuard answers 401', async () => {
    await expect(
      new ClassSectionSchoolScopeGuard(prisma).canActivate(
        noSub({ classSectionId: 'sec-own' }),
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('EnrollmentSchoolScopeGuard answers 401', async () => {
    await expect(
      new EnrollmentSchoolScopeGuard(prisma).canActivate(
        noSub({ id: 'enr-s1' }),
      ),
    ).rejects.toThrow(UnauthorizedException);
  });
});

describe('guard edge cases (INV-TENANCY-013, round 6)', () => {
  const wide = { tenantWide: true, organizationIds: [] };

  it('EnrollmentSchoolScopeGuard 404s a soft-deleted enrolment', async () => {
    await expect(
      new EnrollmentSchoolScopeGuard(prisma).canActivate(
        ctx(request(A, school1, { id: 'enr-softdeleted' })),
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('a class-less section is visible to a tenant-wide admin only', async () => {
    const guard = new ClassSectionSchoolScopeGuard(prisma);
    const params = { classSectionId: 'sec-classless' };
    await expect(
      guard.canActivate(ctx(request(A, wide, params))),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(ctx(request(A, school1, params))),
    ).rejects.toThrow(NotFoundException);
  });

  it('a tenant-wide teacher row never opens a class-less section', async () => {
    await expect(
      new ClassSectionSchoolScopeGuard(prisma).canActivate(
        ctx(request(A, wide, { classSectionId: 'sec-classless' }, ['teacher'])),
      ),
    ).rejects.toThrow(NotFoundException);
  });
});
