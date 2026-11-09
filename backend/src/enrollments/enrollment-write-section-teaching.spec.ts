import { NotFoundException } from '@nestjs/common';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { APP_ROLES } from '../auth/app-roles';
import { EnrollmentWriteScopeGuard } from './enrollment-write-scope.guard';

/**
 * Convergence repro, enrollments candidates c1r1 / c2r1 / c2r2 / c2r4
 * (INV-AUTHZ-007), section half. The student half is closed by the merged
 * enrollment-write-teacher-relationship.spec.ts. Here the teacher teaches the
 * student (class teacher of SEC_TAUGHT) but names a DIFFERENT school section
 * (SEC_OTHER, not taught) as the write target. The section-roster read route
 * requires a section relationship for a teacher (sectionReadRelationshipHolds,
 * school-scoped-resource.guards.ts:206); the enrolment write does not, so the
 * write is admitted. Expected: 404, the same refusal the student half gives.
 */
const id = (n: number) => `00000000-0000-4000-8000-0000000000${n}`;
const A = 'tenant-a';
const STU_S1 = id(21);
const SEC_TAUGHT = id(31);
const SEC_OTHER = id(32);
const STAFF_T = id(41);
const OTHER_STAFF = id(42);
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

const fixture = () =>
  asPrisma({
    student_enrollments: table([]),
    staff: table([
      {
        id: STAFF_T,
        user_id: TEACHER_USER,
        tenant_id: A,
        organization_id: 'school-1',
        deleted_at: null,
      },
    ]),
    students: table([
      {
        id: STU_S1,
        tenant_id: A,
        organization_id: 'school-1',
        deleted_at: null,
        // The teacher IS the class teacher of the student's current section.
        student_enrollments: [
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
        ],
      },
    ]),
    // SEC_OTHER: same school, but the teacher neither teaches nor is its class
    // teacher, and it has no timetable assignment for them.
    class_sections: table([
      {
        id: SEC_TAUGHT,
        tenant_id: A,
        academic_years: CURRENT_YEAR,
        class_teacher_id: STAFF_T,
        timetable_entries: [],
        classes: { tenant_id: A, organization_id: 'school-1' },
      },
      {
        id: SEC_OTHER,
        tenant_id: A,
        academic_years: CURRENT_YEAR,
        class_teacher_id: OTHER_STAFF,
        timetable_entries: [],
        classes: { tenant_id: A, organization_id: 'school-1' },
      },
    ]),
    // No timetable assignment for the teacher in either section.
    timetable_entries: table([]),
  });

const school1 = { tenantWide: false, organizationIds: ['school-1'] };

const writeRequest = (classSectionId: string) => ({
  user: { sub: TEACHER_USER, tenant_id: A },
  organizationScope: school1,
  authorizedRoleRows: [
    { role: APP_ROLES.TEACHER, organization_id: 'school-1' },
  ],
  body: { student_id: STU_S1, class_section_id: classSectionId },
});

const canActivate = (req: object) =>
  new EnrollmentWriteScopeGuard(fixture()).canActivate({
    switchToHttp: () => ({ getRequest: () => req }),
  } as never);

describe('c1r1/c2r1/c2r4 repro: teacher POST /enrollments must prove the target section too (INV-AUTHZ-007)', () => {
  it('control: a teacher admitted into the section they teach', async () => {
    await expect(canActivate(writeRequest(SEC_TAUGHT))).resolves.toBe(true);
  });

  it('REPRO: refuses a teacher writing into a section they do not teach, with 404', async () => {
    await expect(canActivate(writeRequest(SEC_OTHER))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
