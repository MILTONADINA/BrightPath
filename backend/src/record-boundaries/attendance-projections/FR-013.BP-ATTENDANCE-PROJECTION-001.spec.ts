import { AttendanceStatsService } from '../../attendance/attendance-stats.service';
import { RecordBoundariesAttendanceProjectionsService } from './attendance-projections.service';
import {
  COHORT,
  LEARNER,
  LEARNER_USER,
  QUERY,
  SCHOOL,
  TENANT,
  V1,
  V2,
  projectionDb,
} from './attendance-projection-fixture.spec-helper';

const course = (prisma: unknown) =>
  new RecordBoundariesAttendanceProjectionsService(
    prisma as never,
  ).learnerCourses(LEARNER_USER, TENANT, LEARNER, QUERY);

describe('BP-ATTENDANCE-PROJECTION-001 FR-013 explicit numerator, denominator, exclusions, period, timezone and policy version', () => {
  it('BP-ATTENDANCE-PROJECTION-001 FR-013: a course view states its figures and every labelled basis, with excused counted in the denominator only', async () => {
    const prisma = projectionDb({
      sessions: [
        { n: 1, status: 'PRESENT' },
        { n: 2, status: 'PRESENT' },
        { n: 3, status: 'ABSENT' },
        { n: 4, status: 'EXCUSED' },
        { n: 5, status: null },
      ],
    });
    const page = await course(prisma);
    const {
      projection: p,
      committed_sessions,
      uncommitted_sessions,
    } = page.items[0];
    expect([
      p.numerator,
      p.denominator,
      p.exclusions,
      p.present,
      p.absent,
      p.excused,
    ]).toEqual([2, 4, 0, 2, 1, 1]);
    expect(p.labelledRate).toBe(50);
    expect(p).toMatchObject({
      period: QUERY,
      timezone: 'Africa/Accra',
      policyVersion: { id: V1.id, versionNo: 1 },
      policyState: 'BOUND',
      sessionAggregation: 'PER_LEARNER_SESSION_MARK',
      rateBasis: 'PRESENT_OVER_COUNTED_MARKS',
      exclusionBasis: 'UNMARKED',
      unmarkedTreatment: 'EXCLUDED_NOT_ABSENT',
      excusedTreatment: 'POLICY_UNDEFINED',
      excusedAppliedBasis: 'COUNTED_IN_DENOMINATOR_NOT_NUMERATOR',
    });
    expect([committed_sessions, uncommitted_sessions]).toEqual([4, 1]);
    // The incomplete session is labelled, not silently dropped or counted as absence.
    expect(p.completeness).toBe('INCOMPLETE');
    expect(p.incompleteReasons).toEqual(['UNCOMMITTED_SESSIONS']);
    expect(page).toMatchObject({
      period: QUERY,
      timezone: 'Africa/Accra',
      policy_version: { id: V1.id, versionNo: 1 },
      decision_use: 'NONE',
    });
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-013: marks committed under an earlier policy version are labelled CHANGED_POLICY rather than merged silently', async () => {
    const prisma = projectionDb({
      sessions: [
        { n: 1, status: 'PRESENT', policy: V1.id },
        { n: 2, status: 'ABSENT', policy: V2.id },
      ],
      policies: [V2, V2, V2],
    });
    const page = await course(prisma);
    expect(page.items[0].projection).toMatchObject({
      policyVersion: { id: V2.id, versionNo: 2 },
      completeness: 'INCOMPLETE',
    });
    expect(page.items[0].projection.incompleteReasons).toContain(
      'CHANGED_POLICY',
    );
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-013: a projection never carries a truancy, conduct, risk, progression or warning decision', async () => {
    const page = await course(
      projectionDb({
        sessions: [
          { n: 1, status: 'ABSENT' },
          { n: 2, status: 'ABSENT' },
        ],
      }),
    );
    expect(page.items[0].projection.labelledRate).toBe(0);
    expect(page.items[0].projection.decisionUse).toBe('NONE');
    expect(JSON.stringify(page)).not.toMatch(
      /truan|conduct|risk|progress|warning|flag|alert/i,
    );
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-013: the register view counts UNMARKED as an exclusion, never an absence, and labels the period, timezone and school policy', async () => {
    const groupBy = jest.fn().mockResolvedValue([
      { status: 'present', _count: { status: 3 } },
      { status: 'absent', _count: { status: 1 } },
      { status: 'excused', _count: { status: 1 } },
      { status: null, _count: { status: 2 } },
    ]);
    const prisma: Record<string, any> = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: SCHOOL }),
      },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      attendance_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({ id: V1.id, version_no: 1 }),
      },
      attendance_entries: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy,
      },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
      Promise.resolve(work(prisma)),
    );
    const out = await new AttendanceStatsService(
      prisma as never,
    ).getStudentStats(
      'parent-user',
      'student-1',
      new Date('2026-09-01T00:00:00Z'),
      new Date('2026-09-30T00:00:00Z'),
      ['parent'],
    );
    expect([
      out.numerator,
      out.denominator,
      out.exclusions,
      out.absent,
    ]).toEqual([3, 5, 2, 1]);
    expect(out.labelledRate).toBe(60);
    expect(out).toMatchObject({
      period: { from: '2026-09-01', to: '2026-09-30' },
      timezone: 'Africa/Nairobi',
      policyVersion: { id: V1.id, versionNo: 1 },
      unmarkedTreatment: 'EXCLUDED_NOT_ABSENT',
      decisionUse: 'NONE',
      completeness: 'INCOMPLETE',
    });
    expect(out.incompleteReasons).toContain('UNMARKED_EXCLUDED');
    expect(groupBy.mock.calls[0][0].where.attendance_records).toMatchObject({
      tenant_id: TENANT,
      date: {
        gte: new Date('2026-09-01T00:00:00Z'),
        lte: new Date('2026-09-30T00:00:00Z'),
      },
    });
  });

  it('BP-ATTENDANCE-PROJECTION-001 FR-013: every course source read of the projection is scoped to the tenant and the school', async () => {
    const prisma = projectionDb({ sessions: [{ n: 1, status: 'PRESENT' }] });
    await course(prisma);
    for (const model of [
      'attendance_sessions',
      'attendance_session_marks',
      'attendance_commits',
      'attendance_commit_marks',
    ]) {
      expect(prisma[model].findMany.mock.calls[0][0].where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    }
    expect(
      prisma.attendance_sessions.findMany.mock.calls[0][0].where.cohort_id,
    ).toEqual({ in: [COHORT] });
  });
});
