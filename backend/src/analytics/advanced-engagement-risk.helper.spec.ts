import {
  AT_RISK_RESULT_LIMIT,
  AT_RISK_SCAN_PAGE_SIZE,
  scanAtRiskStudents,
} from './advanced-engagement-risk.helper';
import { PrismaService } from '../prisma/prisma.service';
import { findForbiddenFields } from './lms-analytics-recognition.helper';
import {
  LEGACY_CUE_LIMITS,
  toReviewRequiredCueRow,
} from './legacy-risk-cue.helper';

/**
 * Regression battery for the "at-risk detection only ever looked at an
 * arbitrary 100 students" defect. The cap must live on the OUTPUT (worst-N by
 * risk), never on the INPUT (who gets scored), and every page must stay
 * bounded — an unbounded findMany would be a different, equally bad bug.
 */
describe('scanAtRiskStudents', () => {
  const makeStudent = (i: number) => ({
    id: `s${String(i).padStart(4, '0')}`,
    admission_number: `ADM${i}`,
    profiles: { full_name: `Student ${i}` },
  });

  const prisma = {
    students: { findMany: jest.fn() },
    grades: { groupBy: jest.fn() },
    attendance_entries: {
      findMany: jest.fn().mockResolvedValue([]),
      groupBy: jest.fn(),
    },
  };
  const asPrisma = () => prisma as unknown as PrismaService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.grades.groupBy.mockResolvedValue([]);
    prisma.attendance_entries.groupBy.mockResolvedValue([]);
  });

  it('scores students BEYOND the first page (the whole population, not a 100-row sample)', async () => {
    // A full page of healthy students, then a second page holding the only
    // genuinely at-risk student. The old single-page read never fetched him.
    const page1 = Array.from({ length: AT_RISK_SCAN_PAGE_SIZE }, (_, i) =>
      makeStudent(i),
    );
    const straggler = makeStudent(9999);
    prisma.students.findMany
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce([straggler]);
    prisma.attendance_entries.groupBy
      .mockResolvedValueOnce([]) // page 1: no attendance data -> safe
      .mockResolvedValueOnce([
        { student_id: straggler.id, status: 'present', _count: { _all: 4 } },
        { student_id: straggler.id, status: 'absent', _count: { _all: 6 } },
      ]);

    const result = await scanAtRiskStudents(asPrisma(), 'tenant-1');

    expect(prisma.students.findMany).toHaveBeenCalledTimes(2);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(straggler.id);
    expect(result[0].attendanceRate).toBe(40);
    expect(result[0].reasons).toContain('Poor attendance');
  });

  it('pages by deterministic keyset (id > cursor, ORDER BY id ASC) with a bounded take', async () => {
    const page1 = Array.from({ length: AT_RISK_SCAN_PAGE_SIZE }, (_, i) =>
      makeStudent(i),
    );
    prisma.students.findMany
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce([]);

    await scanAtRiskStudents(asPrisma(), 'tenant-1');

    const first = prisma.students.findMany.mock.calls[0][0];
    expect(first.take).toBe(AT_RISK_SCAN_PAGE_SIZE);
    expect(first.orderBy).toEqual({ id: 'asc' });
    expect(first.where).toEqual({
      tenant_id: 'tenant-1',
      deleted_at: null,
      current_status: 'active',
    });
    expect(first.where.id).toBeUndefined();

    const second = prisma.students.findMany.mock.calls[1][0];
    expect(second.take).toBe(AT_RISK_SCAN_PAGE_SIZE);
    expect(second.where.id).toEqual({ gt: page1[page1.length - 1].id });
    expect(second.where.tenant_id).toBe('tenant-1');
  });

  it('stops after a short page instead of issuing another query', async () => {
    prisma.students.findMany.mockResolvedValueOnce([makeStudent(1)]);

    await scanAtRiskStudents(asPrisma(), 'tenant-1');

    expect(prisma.students.findMany).toHaveBeenCalledTimes(1);
  });

  it('returns [] and runs no aggregates when the tenant has no active students', async () => {
    prisma.students.findMany.mockResolvedValueOnce([]);

    const result = await scanAtRiskStudents(asPrisma(), 'tenant-1');

    expect(result).toEqual([]);
    expect(prisma.grades.groupBy).not.toHaveBeenCalled();
    expect(prisma.attendance_entries.groupBy).not.toHaveBeenCalled();
  });

  it('caps the OUTPUT at `limit`, keeps the WORST rows, and discloses the true total', async () => {
    const students = [1, 2, 3, 4, 5].map(makeStudent);
    prisma.students.findMany.mockResolvedValueOnce(students);
    // Escalating academic risk: s5 worst (avg 10), s1 mildest (avg 55).
    prisma.grades.groupBy.mockResolvedValueOnce([
      { student_id: students[0].id, _avg: { percentage: 55 } },
      { student_id: students[1].id, _avg: { percentage: 45 } },
      { student_id: students[2].id, _avg: { percentage: 30 } },
      { student_id: students[3].id, _avg: { percentage: 20 } },
      { student_id: students[4].id, _avg: { percentage: 10 } },
    ]);
    prisma.attendance_entries.groupBy.mockResolvedValueOnce([
      // s5: 0% attendance -> 40 + 40 = 80 (worst).
      { student_id: students[4].id, status: 'absent', _count: { _all: 10 } },
      // s4: 80% attendance -> 40 + 20 = 60 (second worst).
      { student_id: students[3].id, status: 'present', _count: { _all: 8 } },
      { student_id: students[3].id, status: 'absent', _count: { _all: 2 } },
      // s1: below-average grades + declining attendance -> 20 + 20 = 40.
      { student_id: students[0].id, status: 'present', _count: { _all: 8 } },
      { student_id: students[0].id, status: 'absent', _count: { _all: 2 } },
    ]);

    const result = await scanAtRiskStudents(asPrisma(), 'tenant-1', 2, 500);

    expect(result).toHaveLength(2);
    expect(result.map((r) => r.id)).toEqual([students[4].id, students[3].id]);
    expect(result[0].riskScore).toBeGreaterThanOrEqual(result[1].riskScore);
    // 5 students are at risk; only 2 are returned — the caller is told.
    expect(result.every((r) => r.totalAtRisk === 5)).toBe(true);
    expect(result.every((r) => r.limit === 2)).toBe(true);
  });

  it('counts at-risk students found on LATER pages in the disclosed total', async () => {
    const page1 = [makeStudent(1), makeStudent(2)];
    const page2 = [makeStudent(3)];
    prisma.students.findMany
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page2);
    prisma.attendance_entries.groupBy
      .mockResolvedValueOnce([
        { student_id: page1[0].id, status: 'absent', _count: { _all: 1 } },
        { student_id: page1[1].id, status: 'absent', _count: { _all: 1 } },
      ])
      .mockResolvedValueOnce([
        { student_id: page2[0].id, status: 'absent', _count: { _all: 1 } },
      ]);

    const result = await scanAtRiskStudents(asPrisma(), 'tenant-1', 1, 2);

    expect(result).toHaveLength(1);
    expect(result[0].totalAtRisk).toBe(3);
  });

  it('INV-TRUTH-004 exhausts pages beyond the former internal scan ceiling', async () => {
    const population = 501;
    let next = 0;
    prisma.students.findMany.mockImplementation(async () =>
      next < population ? [makeStudent(next++)] : [],
    );
    prisma.attendance_entries.groupBy.mockImplementation(async (args) => [
      {
        student_id: args.where.student_id.in[0],
        status: 'absent',
        _count: { _all: 1 },
      },
    ]);

    const result = await scanAtRiskStudents(asPrisma(), 'tenant-large', 1, 1);

    expect(prisma.students.findMany).toHaveBeenCalledTimes(population + 1);
    expect(result).toHaveLength(1);
    expect(result[0].totalAtRisk).toBe(population);
  });

  it('scopes every aggregate by tenant_id and never caps the aggregate itself', async () => {
    const students = [makeStudent(1)];
    prisma.students.findMany.mockResolvedValueOnce(students);

    await scanAtRiskStudents(asPrisma(), 'tenant-1');

    const gradeArgs = prisma.grades.groupBy.mock.calls[0][0];
    expect(gradeArgs.where).toEqual({
      tenant_id: 'tenant-1',
      deleted_at: null,
      student_id: { in: [students[0].id] },
    });
    expect(gradeArgs.by).toEqual(['student_id']);
    expect(gradeArgs._avg).toEqual({ percentage: true });
    expect(gradeArgs).not.toHaveProperty('take');

    const attArgs = prisma.attendance_entries.groupBy.mock.calls[0][0];
    expect(attArgs.where).toEqual({
      tenant_id: 'tenant-1',
      student_id: { in: [students[0].id] },
    });
    expect(attArgs.by).toEqual(['student_id', 'status']);
    expect(attArgs).not.toHaveProperty('take');
  });

  it('defaults the output cap to AT_RISK_RESULT_LIMIT', async () => {
    const students = Array.from({ length: AT_RISK_RESULT_LIMIT + 5 }, (_, i) =>
      makeStudent(i),
    );
    prisma.students.findMany.mockResolvedValueOnce(students);
    prisma.attendance_entries.groupBy.mockResolvedValueOnce(
      students.map((s) => ({
        student_id: s.id,
        status: 'absent',
        _count: { _all: 1 },
      })),
    );

    const result = await scanAtRiskStudents(asPrisma(), 'tenant-1');

    expect(result).toHaveLength(AT_RISK_RESULT_LIMIT);
    expect(result[0].totalAtRisk).toBe(AT_RISK_RESULT_LIMIT + 5);
    expect(result[0].limit).toBe(AT_RISK_RESULT_LIMIT);
  });

  it('does not treat 18/20 as an 18 percent failing score', async () => {
    const student = makeStudent(18);
    prisma.students.findMany.mockResolvedValueOnce([student]);
    prisma.grades.groupBy.mockImplementationOnce(async (args) =>
      args._avg.percentage
        ? [{ student_id: student.id, _avg: { percentage: 90 } }]
        : [{ student_id: student.id, _avg: { marks_obtained: 18 } }],
    );

    const result = await scanAtRiskStudents(asPrisma(), 'tenant-scale');

    expect(prisma.grades.groupBy.mock.calls[0][0]._avg).toEqual({
      percentage: true,
    });
    expect(result).toEqual([]);
  });

  it('preserves percentage risk decisions across 20-, 50-, and 100-mark scales', async () => {
    const students = [makeStudent(20), makeStudent(50), makeStudent(100)];
    prisma.students.findMany.mockResolvedValueOnce(students);
    prisma.grades.groupBy.mockResolvedValueOnce([
      { student_id: students[0].id, _avg: { percentage: 90 } }, // 18/20
      { student_id: students[1].id, _avg: { percentage: 80 } }, // 40/50
      { student_id: students[2].id, _avg: { percentage: 49 } }, // 49/100
    ]);

    const result = await scanAtRiskStudents(asPrisma(), 'tenant-scales');

    expect(result).not.toHaveLength(0);
    expect(result.map((row) => row.id)).toEqual([students[2].id]);
    expect(result[0]).toMatchObject({
      averageGrade: 49,
      reasons: ['Low academic performance'],
    });
  });
});

/**
 * Feature 63 D3 anchor (FR-005, FR-006, FR-007, US-63.2): the legacy scan runs
 * over a learner whose activity trace is incomplete (no graded work at all,
 * only attendance). Its output reaches callers only as a review-required cue:
 * SUGGESTED, with reason codes, the sources used and a limits statement, and
 * no risk score, risk level or at-risk label. The scan is read-only, so no
 * at-risk, suspension, grade, placement or notification state is written.
 */
it('BP-BLUEPRINT-0670-001 BP-BLUEPRINT-0670-AC-001: Incomplete activity yields a reviewable cue, never an automatic at-risk state', async () => {
  const incomplete = {
    id: 's0001',
    admission_number: 'ADM1',
    profiles: { full_name: 'Learner One' },
  };
  const noData = {
    id: 's0002',
    admission_number: 'ADM2',
    profiles: { full_name: 'Learner Two' },
  };
  const writes = {
    risk_alerts: {
      create: jest.fn(),
      createMany: jest.fn(),
      upsert: jest.fn(),
    },
    student_risk_scores: { create: jest.fn(), upsert: jest.fn() },
    students: { update: jest.fn(), updateMany: jest.fn() },
    grades: { update: jest.fn(), updateMany: jest.fn() },
    notifications: { create: jest.fn(), createMany: jest.fn() },
    support_cues: { create: jest.fn() },
  };
  const prisma = {
    ...writes,
    students: {
      ...writes.students,
      findMany: jest.fn().mockResolvedValueOnce([incomplete, noData]),
    },
    grades: {
      ...writes.grades,
      // The grades source is missing for both learners.
      groupBy: jest.fn().mockResolvedValue([]),
    },
    attendance_entries: {
      findMany: jest.fn().mockResolvedValue([]),
      groupBy: jest.fn().mockResolvedValue([
        { student_id: incomplete.id, status: 'present', _count: { _all: 3 } },
        { student_id: incomplete.id, status: 'absent', _count: { _all: 7 } },
      ]),
    },
  };

  const scanned = await scanAtRiskStudents(
    prisma as unknown as PrismaService,
    'tenant-1',
    AT_RISK_RESULT_LIMIT,
    AT_RISK_SCAN_PAGE_SIZE,
    { tenantWide: false, organizationIds: ['school-a'] },
  );

  // A learner with no activity at all is never turned into a cue.
  expect(scanned.map((row) => row.id)).toEqual([incomplete.id]);
  // Missing grades are not scored as low grades.
  expect(scanned[0].reasons).toEqual(['Poor attendance']);

  const cues = scanned.map(toReviewRequiredCueRow);
  expect(cues).toHaveLength(1);
  const [row] = cues;
  expect(row.studentId).toBe(incomplete.id);
  expect(row.cue.state).toBe('SUGGESTED');
  expect(row.cue.reasonCodes).toEqual(['LOW_ATTENDANCE_SIGNAL']);
  // Only the source actually used is listed; the missing grades source is not claimed.
  expect(row.cue.sources).toEqual(['attendance']);
  expect(row.cue.sources).not.toContain('grades');
  expect(row.cue.limits).toBe(LEGACY_CUE_LIMITS);
  expect(row.cue.limits).toMatch(/prompt for human review, not a finding/);

  // No automatic at-risk output: no score, level or at-risk key survives.
  expect(findForbiddenFields(cues)).toEqual([]);
  expect(JSON.stringify(cues)).not.toMatch(/riskScore|riskLevel|at[-_ ]?risk/i);
  expect(row.cue.state).not.toBe('CONFIRMED_BY_HUMAN');

  // Read-only: no alert, score, suspension, grade, placement or notification write.
  for (const table of Object.values(writes)) {
    for (const write of Object.values(table)) {
      expect(write).not.toHaveBeenCalled();
    }
  }
  // Every read carried the tenant and the school predicate.
  expect(prisma.students.findMany.mock.calls[0][0].where).toMatchObject({
    tenant_id: 'tenant-1',
    organization_id: { in: ['school-a'] },
  });
  expect(prisma.grades.groupBy.mock.calls[0][0].where.tenant_id).toBe(
    'tenant-1',
  );
  expect(
    prisma.attendance_entries.groupBy.mock.calls[0][0].where.tenant_id,
  ).toBe('tenant-1');
});
