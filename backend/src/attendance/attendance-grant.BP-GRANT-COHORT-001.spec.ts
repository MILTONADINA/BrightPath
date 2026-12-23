import { ForbiddenException } from '@nestjs/common';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { AttendanceConfiguredSessionService } from './attendance-configured-session.service';
import { loadEffectiveTeachingAssignments } from '../teacher/teacher-effective-assignment.helper';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';

jest.mock('../teacher/teacher-effective-assignment.helper', () => ({
  loadEffectiveTeachingAssignments: jest.fn(),
}));
jest.mock('../common/pending-schema.helper', () => ({
  requireAppliedSchema: (_f: string, _m: string, fn: () => unknown) => fn(),
}));

const TENANT = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL = '1a000000-0000-4000-8000-00000000001a';
const SIBLING = '1c000000-0000-4000-8000-00000000001c';
const TEACHER = '2d000000-0000-4000-8000-00000000002d';
const STAFF_ROW = '5d000000-0000-4000-8000-00000000005d';
const COHORT = '6a000000-0000-4000-8000-00000000006a';
const OTHER_COHORT = '6b000000-0000-4000-8000-00000000006b';

const assignments = loadEffectiveTeachingAssignments as jest.Mock;

function prismaFake(homeroom: string | null = null) {
  return {
    classes: {
      findFirst: jest.fn(
        async ({ where }: { where: { id: string; tenant_id: string } }) =>
          where.tenant_id === TENANT &&
          [COHORT, OTHER_COHORT].includes(where.id)
            ? {
                organization_id: SCHOOL,
                class_teacher_id: where.id === COHORT ? homeroom : null,
              }
            : null,
      ),
    },
    tenants: { findUnique: jest.fn(async () => ({ timezone: 'UTC' })) },
    staff: { findFirst: jest.fn(async () => ({ id: STAFF_ROW })) },
    class_sections: { findFirst: jest.fn(async () => null) },
    attendance_sessions: { findFirst: jest.fn(), create: jest.fn() },
  };
}

const grant = (
  role: SchoolCapabilityGrant['role'],
  organizationId = SCHOOL,
  capability = 'BP-ATTENDANCE-SESSION-001',
) => ({ organizationId, role, capability }) as SchoolCapabilityGrant;

describe('BP-GRANT-COHORT-001 a teacher grant covers only assigned cohorts', () => {
  beforeEach(() => assignments.mockReset().mockResolvedValue([]));

  it('a teacher with a live teaching assignment to the cohort is admitted at its school', async () => {
    assignments.mockResolvedValue([
      { parentClassId: COHORT, classSectionId: 's1', subjectId: 'x' },
    ]);
    const prisma = prismaFake();
    await expect(
      resolveGrantedAttendanceCohort(prisma as never, TEACHER, TENANT, COHORT, [
        grant('teacher'),
      ]),
    ).resolves.toBe(SCHOOL);
    expect(assignments).toHaveBeenCalledWith(prisma, TENANT, TEACHER, {
      tenantWide: false,
      organizationIds: [SCHOOL],
    });
  });

  it('BP-GRANT-COHORT-002: a teacher grant without an assignment to that cohort is refused', async () => {
    assignments.mockResolvedValue([
      { parentClassId: OTHER_COHORT, classSectionId: 's2', subjectId: 'x' },
    ]);
    await expect(
      resolveGrantedAttendanceCohort(
        prismaFake() as never,
        TEACHER,
        TENANT,
        COHORT,
        [grant('teacher')],
      ),
    ).rejects.toThrow(
      'You can only take attendance for a class you are assigned to',
    );
  });

  it('the homeroom teacher of the cohort is assigned', async () => {
    await expect(
      resolveGrantedAttendanceCohort(
        prismaFake(STAFF_ROW) as never,
        TEACHER,
        TENANT,
        COHORT,
        [grant('teacher')],
      ),
    ).resolves.toBe(SCHOOL);
  });

  it('BP-GRANT-COHORT-003: a teacher grant in a sibling school never reaches this school', async () => {
    assignments.mockResolvedValue([
      { parentClassId: COHORT, classSectionId: 's1', subjectId: 'x' },
    ]);
    await expect(
      resolveGrantedAttendanceCohort(
        prismaFake() as never,
        TEACHER,
        TENANT,
        COHORT,
        [grant('teacher', SIBLING)],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('a school-administrator projection grant covers every cohort of its school', async () => {
    await expect(
      resolveGrantedAttendanceCohort(
        prismaFake() as never,
        TEACHER,
        TENANT,
        COHORT,
        [grant('school_administrator', SCHOOL, 'BP-ATTENDANCE-PROJECTION-001')],
      ),
    ).resolves.toBe(SCHOOL);
    expect(assignments).not.toHaveBeenCalled();
  });

  it('a cohort outside the tenant is refused', async () => {
    await expect(
      resolveGrantedAttendanceCohort(
        prismaFake() as never,
        TEACHER,
        'other-tenant',
        COHORT,
        [grant('teacher')],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-GRANT-COHORT-004: opening a session for an unassigned cohort is refused before any write', async () => {
    const prisma = prismaFake();
    const svc = new AttendanceConfiguredSessionService(prisma as never);
    await expect(
      svc.open(TEACHER, TENANT, [grant('teacher')], {
        cohort_id: COHORT,
        session_date: '2026-11-18',
        configured_session_id: 'morning',
        intent_id: '7a000000-0000-4000-8000-00000000007a',
      } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.attendance_sessions.findFirst).not.toHaveBeenCalled();
    expect(prisma.attendance_sessions.create).not.toHaveBeenCalled();
  });
});
