import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { APP_ROLES } from '../auth/app-roles';
import { EnrollmentWriteScopeGuard } from './enrollment-write-scope.guard';

/**
 * Reproduction (convergence cycle-1 candidate c1r1, INV-AUTHZ-007).
 *
 * POST /enrollments admits TEACHER (enrollments-mutations.controller.ts:47).
 * EnrollmentWriteScopeGuard checks only school scope, so a teacher who teaches
 * no student of school-1 is admitted to write an enrolment for a school-1
 * student into a school-1 section. By-id enrolment reads by the same teacher
 * are denied (school-scoped-resource.guards.ts EnrollmentSchoolScopeGuard ->
 * studentReadRelationshipHolds). The first case below is expected to FAIL on
 * the current code: the guard resolves instead of rejecting.
 */
const id = (n: number) => `00000000-0000-4000-8000-0000000000${n}`;
const A = 'tenant-a';
const STU_S1 = id(21);
const SEC_S1 = id(31);
const TEACHER_USER = 'teacher-user-1';

const table = (rows: Row[]) => ({
  count: jest.fn(async ({ where }: { where: Row }) =>
    rows.filter((row) => matches(row, where)).length,
  ),
});

const prisma = asPrisma({
  student_enrollments: table([]),
  students: table([
    { id: STU_S1, tenant_id: A, organization_id: 'school-1' },
  ]),
  class_sections: table([
    {
      id: SEC_S1,
      tenant_id: A,
      classes: { tenant_id: A, organization_id: 'school-1' },
    },
  ]),
});

const school1 = { tenantWide: false, organizationIds: ['school-1'] };

const writeRequest = (role: string) => ({
  user: { sub: role === APP_ROLES.TEACHER ? TEACHER_USER : 'admin-user', tenant_id: A },
  organizationScope: school1,
  authorizedRoleRows: [{ role, organization_id: 'school-1' }],
  body: { student_id: STU_S1, class_section_id: SEC_S1 },
});

const canActivate = (req: object) =>
  new EnrollmentWriteScopeGuard(prisma).canActivate({
    switchToHttp: () => ({ getRequest: () => req }),
  } as never);

describe('c1r1: teacher POST /enrollments without a teaching relationship', () => {
  it('REPRO: refuses a teacher who does not teach the student (expected FAIL on current code)', async () => {
    // The teacher teaches no student of school-1 (no timetable/class-teacher
    // link exists in this fixture), yet the write guard resolves true.
    await expect(
      canActivate(writeRequest(APP_ROLES.TEACHER)),
    ).rejects.toThrow();
  });

  it('control: an admin of the same school is admitted for the same body', async () => {
    await expect(
      canActivate(writeRequest(APP_ROLES.ADMIN)),
    ).resolves.toBe(true);
  });
});
