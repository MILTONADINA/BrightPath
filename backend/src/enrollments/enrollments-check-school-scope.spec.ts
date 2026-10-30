import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { matches, type Row } from '../common/testing/in-memory-where';
import { scopeFromRoleRows } from '../common/organization-scope.helper';
import type { StudentListReader } from '../common/student-list-scope.helper';
import { EnrollmentsQueryService } from './enrollments-query.service';
import { EnrollmentsService } from './enrollments.service';
import { EnrollmentsListsService } from './enrollments-lists.service';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { EnrollmentsBulkService } from './enrollments-bulk.service';
import { EnrollmentsPromotionsService } from './enrollments-promotions.service';

/**
 * INV-TENANCY-013 - GET /enrollments/check?studentId= names its student in the
 * query string. The student's school is part of the findFirst WHERE, so a
 * sibling-school or foreign-tenant row is neither returned nor probed.
 */
const A = 'tenant-a';
const S1 = 'school-1';
const S2 = 'school-2';

const currentYear = { tenant_id: A, is_current: true };
// st-1 leads sec-1 in school 1; nobody here leads sec-9.
const led = {
  id: 'sec-1',
  tenant_id: A,
  academic_years: currentYear,
  class_teacher_id: 'st-1',
};
const unled = {
  id: 'sec-9',
  tenant_id: A,
  academic_years: currentYear,
  class_teacher_id: null,
};
const enrollment = (
  id: string,
  tenant: string,
  organization_id: string,
  section = led,
) => {
  const own = {
    tenant_id: tenant,
    deleted_at: null,
    status: 'enrolled',
    academic_years: currentYear,
    class_sections: section,
  };
  return {
    id,
    tenant_id: tenant,
    student_id: `stu-${id}`,
    class_section_id: section.id,
    academic_year_id: 'year-1',
    status: 'enrolled',
    deleted_at: null as Date | null,
    students: {
      tenant_id: tenant,
      organization_id,
      deleted_at: null as Date | null,
      student_enrollments: [own],
    },
  };
};
const rows: Row[] = [
  // Legacy un-backfilled row: the same state as 'enrolled', spelled 'active'.
  {
    ...enrollment('legacy', A, S1),
    status: 'active',
    student_id: 'stu-legacy',
  },
  { ...enrollment('gone', A, S1), status: 'withdrawn', student_id: 'stu-gone' },
  enrollment('own', A, S1),
  enrollment('sibling', A, S2),
  enrollment('foreign', 'tenant-b', 'school-b'),
  // Same school, but a section the teacher does not lead.
  enrollment('untaught', A, S1, unled),
  { ...enrollment('removed', A, S1), deleted_at: new Date() },
  {
    ...enrollment('gone-student', A, S1),
    students: { ...enrollment('x', A, S1).students, deleted_at: new Date() },
  },
];

const staff: Row[] = [
  { id: 'st-1', user_id: 'u-teacher-1', organization_id: S1 },
  { id: 'st-0', user_id: 'u-idle', organization_id: S1 },
].map((row) => ({ tenant_id: A, deleted_at: null, ...row }));

const reader = (
  userId: string,
  ...roleRows: [string, string | null][]
): StudentListReader => {
  const authorizedRoleRows = roleRows.map(([role, organization_id]) => ({
    role,
    organization_id,
  }));
  return {
    userId,
    authorizedRoleRows,
    organizationScope: scopeFromRoleRows(authorizedRoleRows),
  };
};
const school1 = reader('u-admin', ['admin', S1]);
const wide = reader('u-admin-t', ['admin', null]);
const none = { userId: 'u-nobody' };
const teacher1 = reader('u-teacher-1', ['teacher', S1]);
const classTeacher1 = reader('u-teacher-1', ['class_teacher', S1]);
const idleTeacher = reader('u-idle', ['teacher', S1]);

describe('GET /enrollments/check is school-scoped (INV-TENANCY-013)', () => {
  let query: EnrollmentsQueryService;
  let service: EnrollmentsService;
  let findFirst: jest.Mock;

  beforeEach(async () => {
    findFirst = jest.fn(
      async ({ where }: { where: Row }) =>
        rows.find((row) => matches(row, where)) ?? null,
    );
    const module = await Test.createTestingModule({
      providers: [
        EnrollmentsQueryService,
        EnrollmentsService,
        {
          provide: PrismaService,
          useValue: {
            student_enrollments: { findFirst },
            staff: {
              findMany: jest.fn(async ({ where }: { where: Row }) =>
                staff.filter((row) => matches(row, where)),
              ),
            },
          },
        },
        { provide: EnrollmentsListsService, useValue: {} },
        { provide: EnrollmentsMutationsService, useValue: {} },
        { provide: EnrollmentsBulkService, useValue: {} },
        { provide: EnrollmentsPromotionsService, useValue: {} },
      ],
    }).compile();
    query = module.get(EnrollmentsQueryService);
    service = module.get(EnrollmentsService);
  });

  const check = (
    studentId: string,
    who: StudentListReader = school1,
    tenant = A,
    section = 'sec-1',
  ) => service.checkExisting(tenant, who, studentId, section, 'year-1');

  it('returns the enrollment of a student in the caller school', async () => {
    await expect(check('stu-own')).resolves.toMatchObject({ id: 'own' });
  });

  it('returns null for a sibling-school student (no row, no probe)', async () => {
    await expect(check('stu-sibling')).resolves.toBeNull();
  });

  it('returns null for another tenant student', async () => {
    await expect(check('stu-foreign')).resolves.toBeNull();
  });

  it('a tenant-wide principal sees every school of its own tenant only', async () => {
    await expect(check('stu-sibling', wide)).resolves.toMatchObject({
      id: 'sibling',
    });
    await expect(check('stu-foreign', wide)).resolves.toBeNull();
  });

  it('fails closed with an empty school scope', async () => {
    await expect(check('stu-own', none)).resolves.toBeNull();
  });

  it('puts the school predicate in the query itself', async () => {
    await check('stu-own');
    expect(findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: A,
      student_id: 'stu-own',
      students: { is: { tenant_id: A, organization_id: { in: [S1] } } },
    });
  });

  it('never returns a soft-deleted enrollment or the enrollment of a soft-deleted student', async () => {
    await expect(check('stu-removed')).resolves.toBeNull();
    await expect(check('stu-gone-student')).resolves.toBeNull();
    await expect(check('stu-gone-student', wide)).resolves.toBeNull();
  });

  describe('a teacher reads only the enrollments of students they teach', () => {
    it.each([
      ['teacher', teacher1],
      ['class_teacher', classTeacher1],
    ])('a %s role row finds the taught student', async (_role, who) => {
      await expect(check('stu-own', who)).resolves.toMatchObject({
        id: 'own',
      });
    });

    it('a same-school student they do not teach is null, not a row', async () => {
      await expect(
        check('stu-untaught', teacher1, A, 'sec-9'),
      ).resolves.toBeNull();
      // The admin of the same school does see it.
      await expect(
        check('stu-untaught', school1, A, 'sec-9'),
      ).resolves.toMatchObject({ id: 'untaught' });
    });

    it('a teacher who teaches nobody, or has no staff row, reads nothing', async () => {
      await expect(check('stu-own', idleTeacher)).resolves.toBeNull();
      await expect(
        check('stu-own', reader('u-nobody', ['teacher', S1])),
      ).resolves.toBeNull();
    });

    it('sibling-school and foreign-tenant students stay hidden from a teacher', async () => {
      await expect(check('stu-sibling', teacher1)).resolves.toBeNull();
      await expect(check('stu-foreign', teacher1)).resolves.toBeNull();
    });

    it('the teaching relationship is part of the findFirst WHERE', async () => {
      await check('stu-own', teacher1);
      const where = findFirst.mock.calls[0][0].where;
      expect(JSON.stringify(where.students)).toContain('class_teacher_id');
      expect(JSON.stringify(where.students)).toContain('st-1');
    });
  });

  it('transfer / create-race callers keep the tenant-only lookup', async () => {
    await expect(
      query.checkExisting(A, 'stu-sibling', 'sec-1', 'year-1'),
    ).resolves.toMatchObject({ id: 'sibling' });
    expect(findFirst.mock.calls[0][0].where).not.toHaveProperty('students');
  });

  describe('legacy `active` rows (finding 13)', () => {
    it('the default status finds a legacy `active` enrollment', async () => {
      await expect(check('stu-legacy')).resolves.toMatchObject({
        id: 'legacy',
      });
    });

    it.each(['enrolled', 'active'])(
      'an explicit status=%s finds the legacy row too',
      async (status) => {
        await expect(
          service.checkExisting(
            A,
            school1,
            'stu-legacy',
            'sec-1',
            'year-1',
            status,
          ),
        ).resolves.toMatchObject({ id: 'legacy' });
      },
    );

    it('a withdrawn enrollment is not "currently enrolled"', async () => {
      await expect(check('stu-gone')).resolves.toBeNull();
      await expect(
        service.checkExisting(
          A,
          school1,
          'stu-gone',
          'sec-1',
          'year-1',
          'withdrawn',
        ),
      ).resolves.toMatchObject({ id: 'gone' });
    });
  });
});
