import { NotFoundException } from '@nestjs/common';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { APP_ROLES } from '../auth/app-roles';
import { EnrollmentWriteScopeGuard } from './enrollment-write-scope.guard';

/**
 * Convergence cycle-1 finding c1r1, INV-AUTHZ-007.
 *
 * POST /enrollments admits TEACHER (enrollments-mutations.controller.ts). Before
 * the fix EnrollmentWriteScopeGuard checked only school scope, so a teacher who
 * teaches no student of school-1 was admitted to write an enrolment for a
 * school-1 student. The by-id read of the same student by the same teacher is
 * refused (studentReadRelationshipHolds). The write must prove the same teaching
 * relationship and refuse with 404 otherwise.
 */
const id = (n: number) => `00000000-0000-4000-8000-0000000000${n}`;
const A = 'tenant-a';
const STU_S1 = id(21);
const SEC_S1 = id(31);
const STAFF_T = id(41);
const TEACHER_USER = 'teacher-user-1';
const CURRENT_YEAR = { tenant_id: A, is_current: true };

const table = (rows: Row[]) => ({
  count: jest.fn(
    async ({ where }: { where: Row }) =>
      rows.filter((row) => matches(row, where)).length,
  ),
  findFirst: jest.fn(
    async ({ where }: { where: Row }) =>
      rows.find((row) => matches(row, where)) ?? null,
  ),
  findMany: jest.fn(async ({ where }: { where: Row }) =>
    rows.filter((row) => matches(row, where)),
  ),
});

/**
 * `teaches`: the teacher is staff of school-1 and class teacher of the section
 * the student is enrolled in for the current year. Otherwise the teacher has no
 * staff row and the student has no enrolment (the original repro fixture).
 */
const fixture = (teaches: boolean) =>
  asPrisma({
    student_enrollments: table([]),
    staff: table(
      teaches
        ? [
            {
              id: STAFF_T,
              user_id: TEACHER_USER,
              tenant_id: A,
              organization_id: 'school-1',
              deleted_at: null,
            },
          ]
        : [],
    ),
    students: table([
      {
        id: STU_S1,
        tenant_id: A,
        organization_id: 'school-1',
        deleted_at: null,
        student_enrollments: teaches
          ? [
              {
                tenant_id: A,
                deleted_at: null,
                status: 'active',
                academic_years: CURRENT_YEAR,
                class_sections: {
                  tenant_id: A,
                  academic_years: CURRENT_YEAR,
                  class_teacher_id: STAFF_T,
                  timetable_entries: [],
                },
              },
            ]
          : [],
      },
    ]),
    class_sections: table([
      {
        id: SEC_S1,
        tenant_id: A,
        academic_years: CURRENT_YEAR,
        // The teacher is the class teacher of the section the write names.
        class_teacher_id: teaches ? STAFF_T : null,
        timetable_entries: [],
        classes: { tenant_id: A, organization_id: 'school-1' },
      },
    ]),
    timetable_entries: table([]),
  });

const school1 = { tenantWide: false, organizationIds: ['school-1'] };

const writeRequest = (role: string) => ({
  user: {
    sub: role === APP_ROLES.TEACHER ? TEACHER_USER : 'admin-user',
    tenant_id: A,
  },
  organizationScope: school1,
  authorizedRoleRows: [{ role, organization_id: 'school-1' }],
  body: { student_id: STU_S1, class_section_id: SEC_S1 },
});

const canActivate = (prisma: ReturnType<typeof fixture>, req: object) =>
  new EnrollmentWriteScopeGuard(prisma).canActivate({
    switchToHttp: () => ({ getRequest: () => req }),
  } as never);

describe('c1r1: teacher POST /enrollments needs a teaching relationship', () => {
  it('refuses a teacher who does not teach the student with 404', async () => {
    await expect(
      canActivate(fixture(false), writeRequest(APP_ROLES.TEACHER)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('admits a teacher who teaches the student in the current year', async () => {
    await expect(
      canActivate(fixture(true), writeRequest(APP_ROLES.TEACHER)),
    ).resolves.toBe(true);
  });

  it('control: an admin of the same school is admitted for the same body', async () => {
    await expect(
      canActivate(fixture(false), writeRequest(APP_ROLES.ADMIN)),
    ).resolves.toBe(true);
  });
});
