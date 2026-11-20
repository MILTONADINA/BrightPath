import { RecordBoundariesAttendanceProjectionsService } from './attendance-projections.service';
import { attendanceWarningsDisplayable } from './attendance-projection-view.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import { DomainException } from '../../common/errors/domain.exception';
import { RECORD_BOUNDARY_PAGE_MAX } from '../record-boundary-common.helper';
import {
  COHORT,
  COHORT_2,
  LEARNER,
  LEARNER_USER,
  QUERY,
  SCHOOL,
  TENANT,
  projectionDb,
} from './attendance-projection-fixture.spec-helper';

jest.mock('../../common/capabilities/record-boundaries.capabilities', () => ({
  ...jest.requireActual(
    '../../common/capabilities/record-boundaries.capabilities',
  ),
  isRecordBoundaryGranted: jest.fn().mockReturnValue(false),
}));
import { isRecordBoundaryGranted } from '../../common/capabilities/record-boundaries.capabilities';

const OTHER = '00000000-0000-4000-8000-0000000000c9';
const codeOf = async (work: Promise<unknown>) =>
  ((await work.catch((e: unknown) => e)) as DomainException).code;
const svc = (prisma: unknown) =>
  new RecordBoundariesAttendanceProjectionsService(prisma as never);

describe('BP-ATTENDANCE-PROJECTION-001 FR-015 own course percentages, warnings and instructor rosters', () => {
  it('BP-ATTENDANCE-PROJECTION-001 FR-015: a learner with two courses sees each course with its own exact denominator and source version', async () => {
    const prisma = projectionDb({
      cohorts: [
        { id: COHORT, name: 'Maths' },
        { id: COHORT_2, name: 'English' },
      ],
      sessions: [
        { n: 1, cohort: COHORT, status: 'PRESENT' },
        { n: 2, cohort: COHORT, status: 'ABSENT' },
        { n: 3, cohort: COHORT_2, status: 'PRESENT' },
      ],
    });
    const page = await svc(prisma).learnerCourses(
      LEARNER_USER,
      TENANT,
      LEARNER,
      QUERY,
    );
    const [maths, english] = page.items;
    expect([
      maths.cohort_name,
      maths.projection.numerator,
      maths.projection.denominator,
      maths.projection.labelledRate,
    ]).toEqual(['Maths', 1, 2, 50]);
    expect([
      english.cohort_name,
      english.projection.numerator,
      english.projection.denominator,
      english.projection.labelledRate,
    ]).toEqual(['English', 1, 1, 100]);
    expect(maths.source_version).toMatch(/^[0-9a-f]{64}$/);
    expect(english.source_version).not.toBe(maths.source_version);
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-015: a guardian with no link to the learner gets the same non-disclosing not-found and no attendance row is read', async () => {
    const prisma = projectionDb({
      sessions: [{ n: 1, status: 'PRESENT' }],
      student: { profile_id: OTHER },
      guardianLink: null,
    });
    expect(
      await codeOf(
        svc(prisma).learnerCourses(LEARNER_USER, TENANT, LEARNER, QUERY),
      ),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
    expect(prisma.attendance_sessions.findMany).not.toHaveBeenCalled();
    expect(prisma.attendance_commit_marks.findMany).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-015: the page size is capped and a further page is signalled by a cursor on the last returned course', async () => {
    const cohorts = [
      { id: COHORT, name: 'Maths' },
      { id: COHORT_2, name: 'English' },
    ];
    const prisma = projectionDb({
      cohorts,
      sessions: [{ n: 1, status: 'PRESENT' }],
    });
    const page = await svc(prisma).learnerCourses(
      LEARNER_USER,
      TENANT,
      LEARNER,
      { ...QUERY, limit: 1 },
    );
    expect(page.items).toHaveLength(1);
    expect(page.next_cursor).toBe(COHORT);
    expect(prisma.classes.findMany.mock.calls[0][0].take).toBe(2);
    const big = projectionDb({ cohorts, sessions: [] });
    await svc(big).learnerCourses(LEARNER_USER, TENANT, LEARNER, {
      ...QUERY,
      limit: 5000,
    });
    expect(big.classes.findMany.mock.calls[0][0].take).toBe(
      RECORD_BOUNDARY_PAGE_MAX + 1,
    );
    expect(big.classes.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-015: a tenant-wide actor who is not assigned to the roster has no privileged view of it', async () => {
    const prisma = projectionDb({ sessions: [], overrides: {} });
    prisma.classes.findFirst.mockResolvedValue({
      id: COHORT,
      name: 'Maths',
      organization_id: SCHOOL,
      class_teacher_id: 'someone-else',
    });
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-me' });
    const scope = { tenantWide: true, organizationIds: [] as string[] };
    expect(
      await codeOf(
        svc(prisma).rosterLearners('admin-user', TENANT, scope, COHORT, QUERY),
      ),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
    expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    expect(prisma.attendance_commit_marks.findMany).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-015: an instructor whose school scope excludes the cohort school sees nothing, and not even whether the cohort exists', async () => {
    const prisma = projectionDb({ sessions: [] });
    prisma.classes.findFirst.mockResolvedValue({
      id: COHORT,
      name: 'Maths',
      organization_id: SCHOOL,
      class_teacher_id: 'staff-me',
    });
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-me' });
    const scope = {
      tenantWide: false,
      organizationIds: ['00000000-0000-4000-8000-0000000000bb'],
    };
    expect(
      await codeOf(
        svc(prisma).rosterLearners(
          'teacher-user',
          TENANT,
          scope,
          COHORT,
          QUERY,
        ),
      ),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-015: a subject teacher assigned to a section of the cohort sees the roster with exact per-learner figures', async () => {
    const prisma = projectionDb({
      sessions: [
        { n: 1, status: 'PRESENT' },
        { n: 2, status: 'ABSENT' },
      ],
    });
    prisma.classes.findFirst.mockResolvedValue({
      id: COHORT,
      name: 'Maths',
      organization_id: SCHOOL,
      class_teacher_id: null,
    });
    prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs-1' });
    prisma.student_enrollments.findMany.mockResolvedValue([
      { student_id: LEARNER },
    ]);
    const scope = { tenantWide: false, organizationIds: [SCHOOL] };
    const page = await svc(prisma).rosterLearners(
      'teacher-user',
      TENANT,
      scope,
      COHORT,
      QUERY,
    );
    expect(
      page.items.map((i) => [
        i.learner_id,
        i.projection.numerator,
        i.projection.denominator,
      ]),
    ).toEqual([[LEARNER, 1, 2]]);
    expect(
      prisma.class_subjects.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, teacher_id: 'teacher-user' });
  });

  describe('the warning display', () => {
    beforeEach(() =>
      (isRecordBoundaryGranted as jest.Mock).mockReturnValue(false),
    );

    it('BP-ATTENDANCE-PROJECTION-001 FR-015: a warning appears only with the approved capability AND a reasoned warning, and no reasoned warning source exists', () => {
      expect(attendanceWarningsDisplayable(['teacher'])).toBe(false);
      (isRecordBoundaryGranted as jest.Mock).mockReturnValue(true);
      // Even with the capability approved, a percentage alone is not a reasoned warning.
      expect(attendanceWarningsDisplayable(['teacher'])).toBe(false);
    });

    it('BP-ATTENDANCE-PROJECTION-001 FR-015: with the capability approved a 0 percent course still carries no warning field', async () => {
      (isRecordBoundaryGranted as jest.Mock).mockReturnValue(true);
      const page = await svc(
        projectionDb({ sessions: [{ n: 1, status: 'ABSENT' }] }),
      ).learnerCourses(LEARNER_USER, TENANT, LEARNER, QUERY);
      expect(page.items[0].projection.labelledRate).toBe(0);
      expect(page).not.toHaveProperty('warnings');
      expect(page.items[0]).not.toHaveProperty('warnings');
    });
  });
});
