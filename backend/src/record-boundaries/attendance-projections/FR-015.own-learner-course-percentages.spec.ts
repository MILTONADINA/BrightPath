import {
  RECORD_BOUNDARY_GRANTS,
  RECORD_BOUNDARY_OPERATIONS as OPS,
} from '../../common/capabilities/record-boundaries.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { RecordBoundariesAttendanceProjectionsService } from './attendance-projections.service';
import { attendanceWarningsDisplayable } from './attendance-projection-view.helper';
import { staffedAt } from '../../teacher/teaching-assignee.spec-helper';

/**
 * FR-015 (BP-ATTENDANCE-PROJECTION-001, BP-BLUEPRINT-0535-AC-001,
 * BP-BLUEPRINT-0536-AC-001): a learner sees only their own course percentages
 * with exact denominator, source version and truthful incompleteness; a warning
 * appears only with the approved warning-display capability and a reasoned
 * warning; instructors see only assigned rosters.
 */
const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL_A = '00000000-0000-4000-8000-0000000000b1';
const LEARNER = '00000000-0000-4000-8000-0000000000c1';
const OTHER_LEARNER = '00000000-0000-4000-8000-0000000000c2';
const LEARNER_USER = '00000000-0000-4000-8000-0000000000d1';
const STRANGER = '00000000-0000-4000-8000-0000000000d9';
const COHORT = '00000000-0000-4000-8000-0000000000e1';
const SESSION_1 = '00000000-0000-4000-8000-0000000000f1';
const SESSION_2 = '00000000-0000-4000-8000-0000000000f2';
const COMMIT_1 = '00000000-0000-4000-8000-000000000101';
const POLICY = '00000000-0000-4000-8000-000000000301';
const QUERY = { from: '2026-09-01', to: '2026-09-30' };

function db(overrides: Record<string, unknown> = {}) {
  const prisma: Record<string, any> = staffedAt(
    {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      attendance_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({ id: POLICY, version_no: 2 }),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({
          organization_id: SCHOOL_A,
          profile_id: LEARNER_USER,
        }),
      },
      student_guardians: { findFirst: jest.fn().mockResolvedValue(null) },
      classes: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: COHORT, name: 'Form 2 East' }]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      class_sections: { findFirst: jest.fn().mockResolvedValue(null) },
      class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
      student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
      attendance_sessions: {
        findMany: jest.fn().mockResolvedValue([
          { id: SESSION_1, cohort_id: COHORT },
          { id: SESSION_2, cohort_id: COHORT },
        ]),
      },
      attendance_session_marks: {
        findMany: jest.fn().mockResolvedValue([
          { session_id: SESSION_1, learner_id: LEARNER },
          { session_id: SESSION_2, learner_id: LEARNER },
        ]),
      },
      attendance_commits: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: COMMIT_1,
            session_id: SESSION_1,
            effect_id: 'effect-1',
            policy_version_id: POLICY,
          },
        ]),
      },
      attendance_commit_marks: {
        findMany: jest.fn().mockResolvedValue([
          {
            commit_id: COMMIT_1,
            session_id: SESSION_1,
            learner_id: LEARNER,
            status: 'PRESENT',
          },
        ]),
      },
      attendance_corrections: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(),
      ...overrides,
    },
    SCHOOL_A,
  );
  prisma.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
    Promise.resolve(work(prisma)),
  );
  return prisma;
}

async function codeOf(work: Promise<unknown>): Promise<string | undefined> {
  const err = await work.catch((e: unknown) => e);
  return err instanceof DomainException ? err.code : undefined;
}

describe('FR-015 own-learner course percentages', () => {
  it('returns the own learner course with exact denominator, source version and truthful incompleteness', async () => {
    const prisma = db();
    const service = new RecordBoundariesAttendanceProjectionsService(
      prisma as never,
    );
    const page = await service.learnerCourses(
      LEARNER_USER,
      TENANT,
      LEARNER,
      QUERY,
    );
    const [course] = page.items;
    expect(course.cohort_id).toBe(COHORT);
    expect(course.projection.numerator).toBe(1);
    expect(course.projection.denominator).toBe(1);
    expect(course.source_version).toMatch(/^[0-9a-f]{64}$/);
    expect(course.committed_sessions).toBe(1);
    expect(course.uncommitted_sessions).toBe(1);
    expect(course.projection.completeness).toBe('INCOMPLETE');
    expect(course.projection.incompleteReasons).toContain(
      'UNCOMMITTED_SESSIONS',
    );
    expect(page.policy_version).toEqual({ id: POLICY, versionNo: 2 });
    expect(page.decision_use).toBe('NONE');
  });

  it('every source read carries the tenant AND school predicate', async () => {
    const prisma = db();
    await new RecordBoundariesAttendanceProjectionsService(
      prisma as never,
    ).learnerCourses(LEARNER_USER, TENANT, LEARNER, QUERY);
    for (const model of [
      'attendance_sessions',
      'attendance_session_marks',
      'attendance_commits',
      'attendance_commit_marks',
      'attendance_corrections',
      'classes',
    ]) {
      const where = prisma[model].findMany.mock.calls[0][0].where;
      expect(where).toEqual(
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
        }),
      );
    }
  });

  it("denies another learner's percentages with a non-disclosing 404", async () => {
    const prisma = db({
      students: {
        findFirst: jest.fn().mockResolvedValue({
          organization_id: SCHOOL_A,
          profile_id: 'someone-else',
        }),
      },
    });
    const service = new RecordBoundariesAttendanceProjectionsService(
      prisma as never,
    );
    expect(
      await codeOf(
        service.learnerCourses(STRANGER, TENANT, OTHER_LEARNER, QUERY),
      ),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
    expect(prisma.attendance_sessions.findMany).not.toHaveBeenCalled();
  });

  it('a guardian link is checked with tenant AND school predicates', async () => {
    const prisma = db({
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ organization_id: SCHOOL_A, profile_id: null }),
      },
      student_guardians: {
        findFirst: jest.fn().mockResolvedValue({ id: 'link-1' }),
      },
    });
    await new RecordBoundariesAttendanceProjectionsService(
      prisma as never,
    ).learnerCourses('guardian-user', TENANT, LEARNER, QUERY);
    expect(prisma.student_guardians.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      student_id: LEARNER,
      students: { tenant_id: TENANT, organization_id: SCHOOL_A },
      guardians: { tenant_id: TENANT, user_id: 'guardian-user' },
    });
  });

  it('with warning display unapproved no warning claim is shown while the projection remains', async () => {
    const page = await new RecordBoundariesAttendanceProjectionsService(
      db() as never,
    ).learnerCourses(LEARNER_USER, TENANT, LEARNER, QUERY);
    expect(page).not.toHaveProperty('warnings');
    expect(page.items[0]).not.toHaveProperty('warnings');
    expect(page.items).toHaveLength(1);
    expect(RECORD_BOUNDARY_GRANTS[OPS.ATTENDANCE_WARNING_DISPLAY]).toEqual([]);
    expect(
      attendanceWarningsDisplayable(['admin', 'teacher', 'student', 'parent']),
    ).toBe(false);
  });

  it('a 0 percent course alone creates no warning', async () => {
    const prisma = db({
      attendance_commit_marks: {
        findMany: jest.fn().mockResolvedValue([
          {
            commit_id: COMMIT_1,
            session_id: SESSION_1,
            learner_id: LEARNER,
            status: 'ABSENT',
          },
        ]),
      },
    });
    const page = await new RecordBoundariesAttendanceProjectionsService(
      prisma as never,
    ).learnerCourses(LEARNER_USER, TENANT, LEARNER, QUERY);
    expect(page.items[0].projection.labelledRate).toBe(0);
    expect(page).not.toHaveProperty('warnings');
  });

  it('an instructor not assigned to the roster is denied (no privileged bypass)', async () => {
    const prisma = db({
      classes: {
        findMany: jest.fn(),
        findFirst: jest.fn().mockResolvedValue({
          id: COHORT,
          name: 'F2E',
          organization_id: SCHOOL_A,
          class_teacher_id: 'staff-x',
        }),
      },
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-me' }) },
    });
    const service = new RecordBoundariesAttendanceProjectionsService(
      prisma as never,
    );
    const scope = { tenantWide: false, organizationIds: [SCHOOL_A] };
    expect(
      await codeOf(
        service.rosterLearners('teacher-user', TENANT, scope, COHORT, QUERY),
      ),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
  });

  it('an assigned instructor sees the roster learners, paginated', async () => {
    const prisma = db({
      classes: {
        findMany: jest.fn(),
        findFirst: jest.fn().mockResolvedValue({
          id: COHORT,
          name: 'F2E',
          organization_id: SCHOOL_A,
          class_teacher_id: 'staff-me',
        }),
      },
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-me' }) },
      student_enrollments: {
        findMany: jest.fn().mockResolvedValue([{ student_id: LEARNER }]),
      },
    });
    const scope = { tenantWide: false, organizationIds: [SCHOOL_A] };
    const page = await new RecordBoundariesAttendanceProjectionsService(
      prisma as never,
    ).rosterLearners('teacher-user', TENANT, scope, COHORT, {
      ...QUERY,
      limit: 100,
    });
    expect(page.items.map((i) => i.learner_id)).toEqual([LEARNER]);
    expect(prisma.student_enrollments.findMany.mock.calls[0][0].take).toBe(101);
  });

  it('refuses an invalid period with a typed 422', async () => {
    const service = new RecordBoundariesAttendanceProjectionsService(
      db() as never,
    );
    expect(
      await codeOf(
        service.learnerCourses(LEARNER_USER, TENANT, LEARNER, {
          from: '2026-10-01',
          to: '2026-09-01',
        }),
      ),
    ).toBe(ErrorCode.ATTENDANCE_PROJECTION_PERIOD_INVALID);
  });
});
