import {
  AT_RISK_RESULT_LIMIT,
  AT_RISK_SCAN_PAGE_SIZE,
  scanAtRiskStudents,
} from './advanced-engagement-risk.helper';
import { PrismaService } from '../prisma/prisma.service';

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
    attendance_entries: { groupBy: jest.fn() },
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
