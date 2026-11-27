import { Test, TestingModule } from '@nestjs/testing';
import { GradesAcademicReportsService } from './grades-academic-reports.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConflictException } from '@nestjs/common';
import { runActivationEvidence } from './transcript-activation-evidence.helper';
import { assertTranscriptActivationEvidenced } from './transcript-activation-gate.helper';

const U = 'user-1';
const T = 'tenant-1';

describe('GradesAcademicReportsService', () => {
  let service: GradesAcademicReportsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    assessments: { groupBy: jest.Mock };
    subjects: { findMany: jest.Mock };
    grades: { groupBy: jest.Mock; findMany: jest.Mock };
    programs: { findFirst: jest.Mock; findMany: jest.Mock };
    program_courses: { findMany: jest.Mock };
    user_roles: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      assessments: { groupBy: jest.fn().mockResolvedValue([]) },
      subjects: { findMany: jest.fn().mockResolvedValue([]) },
      grades: {
        groupBy: jest.fn().mockResolvedValue([]),
        findMany: jest.fn().mockResolvedValue([]),
      },
      programs: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      program_courses: { findMany: jest.fn().mockResolvedValue([]) },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesAcademicReportsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(GradesAcademicReportsService);
  });

  afterEach(() => jest.clearAllMocks());

  // ---- assessmentCoverage ----------------------------------------------
  it('assessmentCoverage returns [] without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.assessmentCoverage(U)).toEqual([]);
  });

  it('assessmentCoverage returns [] when no assessments exist', async () => {
    expect(await service.assessmentCoverage(U)).toEqual([]);
  });

  it('scopes assessment coverage to the caller schools', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'school-a' },
    ]);
    await service.assessmentCoverage(U);
    expect(prisma.assessments.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          class_sections: {
            is: {
              tenant_id: T,
              organization_id: { in: ['school-a'] },
            },
          },
        }),
      }),
    );
  });

  it('assessmentCoverage aggregates per subject, computes coverage, filters by class', async () => {
    prisma.assessments.groupBy
      // total per subject (full set) — includes a null subject_id row that is skipped
      .mockResolvedValueOnce([
        { subject_id: 's1', _count: 2 },
        { subject_id: 's2', _count: 1 },
        { subject_id: null, _count: 3 },
      ])
      // graded assessments per subject (restricted to graded ids, full set)
      .mockResolvedValueOnce([{ subject_id: 's1', _count: 1 }]);
    prisma.grades.groupBy.mockResolvedValueOnce([{ assessment_id: 'a1' }]);
    // s2 has no name row -> falls back to 'Subject'
    prisma.subjects.findMany.mockResolvedValueOnce([
      { id: 's1', name: 'Math' },
    ]);
    const res = await service.assessmentCoverage(U, 'class-1');
    expect(prisma.assessments.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['subject_id'],
        _count: true,
        where: expect.objectContaining({
          tenant_id: T,
          class_section_id: 'class-1',
        }),
      }),
    );
    expect(res).toEqual([
      {
        subject_id: 's1',
        subject_name: 'Math',
        total_assessments: 2,
        graded_count: 1,
        coverage_rate: 50,
      },
      {
        subject_id: 's2',
        subject_name: 'Subject',
        total_assessments: 1,
        graded_count: 0,
        coverage_rate: 0,
      },
    ]);
  });

  it('assessmentCoverage counts the FULL set via groupBy (no 1000-row sampling cap)', async () => {
    // A tenant with far more assessments than the old take:1000 sample would
    // have truncated: the DB-side groupBy must report the true totals.
    prisma.assessments.groupBy
      .mockResolvedValueOnce([{ subject_id: 's1', _count: 5000 }]) // total (full set)
      .mockResolvedValueOnce([{ subject_id: 's1', _count: 4000 }]); // graded subset
    prisma.grades.groupBy.mockResolvedValueOnce(
      Array.from({ length: 4000 }, (_, i) => ({ assessment_id: `a${i}` })),
    );
    prisma.subjects.findMany.mockResolvedValueOnce([
      { id: 's1', name: 'Math' },
    ]);
    const res = await service.assessmentCoverage(U);
    expect(res).toEqual([
      {
        subject_id: 's1',
        subject_name: 'Math',
        total_assessments: 5000,
        graded_count: 4000,
        coverage_rate: 80,
      },
    ]);
    // No sampling cap: the aggregation must not carry a `take`.
    expect(prisma.assessments.groupBy).toHaveBeenCalledWith(
      expect.not.objectContaining({ take: expect.anything() }),
    );
  });

  // ---- programRequirements ---------------------------------------------
  it('programRequirements returns [] without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.programRequirements(U)).toEqual([]);
  });

  it('programRequirements splits core/elective and maps fields', async () => {
    prisma.programs.findMany.mockResolvedValueOnce([
      {
        id: 'p1',
        program_name: 'BSc CS',
        program_type: 'undergraduate',
        credit_hours_required: 120,
        program_courses: [
          { is_core: true, courses: { course_code: 'CS101' } },
          { is_core: false, courses: { course_code: 'CS200' } },
        ],
      },
      {
        id: 'p2',
        program_name: 'Cert',
        program_type: null,
        credit_hours_required: null,
        program_courses: [],
      },
    ]);
    prisma.program_courses.findMany.mockResolvedValueOnce([
      {
        id: 'pc1',
        program_id: 'p1',
        is_core: true,
        courses: { course_code: 'CS101' },
      },
      {
        id: 'pc2',
        program_id: 'p1',
        is_core: false,
        courses: { course_code: 'CS200' },
      },
    ]);
    const res = await service.programRequirements(U);
    expect(prisma.programs.findFirst).not.toHaveBeenCalled();
    expect(res[0]).toEqual({
      id: 'p1',
      program_id: 'p1',
      program_name: 'BSc CS',
      category: 'undergraduate',
      min_credits: 120,
      required_courses: ['CS101'],
      elective_courses: ['CS200'],
    });
    expect(res[1]).toMatchObject({ category: 'General', min_credits: 0 });
  });

  it('programRequirements applies programId filter only when it is a real program', async () => {
    prisma.programs.findFirst.mockResolvedValueOnce({ id: 'p1' });
    await service.programRequirements(U, 'p1');
    expect(prisma.programs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: T, id: 'p1' } }),
    );
  });

  it('programRequirements ignores a programId that is not a tenant program', async () => {
    prisma.programs.findFirst.mockResolvedValueOnce(null);
    await service.programRequirements(U, 'bogus');
    expect(prisma.programs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: T } }),
    );
  });

  it('programRequirements exhausts every program page', async () => {
    const programs = Array.from({ length: 501 }, (_, index) => ({
      id: `program-${index}`,
      program_name: `Program ${index}`,
      program_type: 'certificate',
      credit_hours_required: 20,
      program_courses: [],
    }));
    prisma.programs.findMany.mockImplementation(
      ({
        cursor,
        skip = 0,
        take,
      }: {
        cursor?: { id: string };
        skip?: number;
        take: number;
      }) => {
        const cursorIndex = cursor
          ? programs.findIndex((program) => program.id === cursor.id)
          : 0;
        const start = cursor ? cursorIndex + skip : 0;
        return Promise.resolve(programs.slice(start, start + take));
      },
    );

    const result = await service.programRequirements(U);

    // INV-TRUTH-004 regression: the outer program cap cannot masquerade as all.
    expect(result).toHaveLength(501);
    expect(result[500].program_id).toBe('program-500');
    expect(prisma.programs.findMany).toHaveBeenCalledTimes(2);
  });

  it('programRequirements exhausts nested courses before core/elective filtering', async () => {
    const courseRows = Array.from({ length: 501 }, (_, index) => ({
      id: `program-course-${index}`,
      program_id: 'p1',
      is_core: index < 500,
      courses: { course_code: `COURSE-${index}` },
    }));
    prisma.programs.findMany.mockImplementation(
      ({ select }: { select: { program_courses?: { take?: number } } }) =>
        Promise.resolve([
          {
            id: 'p1',
            program_name: 'Complete curriculum',
            program_type: 'degree',
            credit_hours_required: 120,
            ...(select.program_courses
              ? {
                  program_courses: courseRows.slice(
                    0,
                    select.program_courses.take,
                  ),
                }
              : {}),
          },
        ]),
    );
    prisma.program_courses.findMany.mockImplementation(
      ({
        cursor,
        skip = 0,
        take,
      }: {
        cursor?: { id: string };
        skip?: number;
        take: number;
      }) => {
        const cursorIndex = cursor
          ? courseRows.findIndex((row) => row.id === cursor.id)
          : 0;
        const start = cursor ? cursorIndex + skip : 0;
        return Promise.resolve(courseRows.slice(start, start + take));
      },
    );

    const [result] = await service.programRequirements(U);

    // INV-TRUTH-004 regression: the 501st elective must survive classification.
    expect(result.required_courses).toHaveLength(500);
    expect(result.elective_courses).toEqual(['COURSE-500']);
    expect(prisma.program_courses.findMany).toHaveBeenCalledTimes(2);
  });

  // ---- recentGradesWithAssessments -------------------------------------
  it('recentGradesWithAssessments returns [] without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.recentGradesWithAssessments(U, 'stu-1')).toEqual([]);
  });

  it('recentGradesWithAssessments maps score, grade, subject and assessment', async () => {
    const date = new Date('2026-01-02T00:00:00.000Z');
    prisma.grades.findMany.mockResolvedValueOnce([
      {
        id: 'g1',
        marks_obtained: 88,
        letter_grade: 'A',
        subjects: { id: 's1', name: 'Math', code: 'MATH' },
        assessments: {
          id: 'a1',
          name: 'Mid',
          max_marks: 100,
          date,
          due_date: null,
        },
      },
      {
        id: 'g2',
        marks_obtained: 40,
        letter_grade: null,
        subjects: null,
        assessments: null,
      },
    ]);
    const res = await service.recentGradesWithAssessments(U, 'stu-1', 2);
    expect(res[0]).toEqual({
      id: 'g1',
      score: 88,
      grade: 'A',
      subjects: { id: 's1', name: 'Math', code: 'MATH' },
      assessments: {
        id: 'a1',
        name: 'Mid',
        total_marks: 100,
        date: date.toISOString(),
      },
    });
    expect(res[1]).toEqual({
      id: 'g2',
      score: 40,
      grade: undefined,
      subjects: { id: '', name: 'Subject', code: undefined },
      assessments: null,
    });
  });

  it('recentGradesWithAssessments clamps the limit into 1..100', async () => {
    await service.recentGradesWithAssessments(U, 'stu-1', 500);
    expect(prisma.grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
  });

  it('recentGradesWithAssessments falls back to due_date when date is null', async () => {
    const due = new Date('2026-03-04T00:00:00.000Z');
    prisma.grades.findMany.mockResolvedValueOnce([
      {
        id: 'g3',
        marks_obtained: 70,
        letter_grade: 'B',
        subjects: { id: 's2', name: 'Bio', code: null },
        assessments: {
          id: 'a2',
          name: 'Final',
          max_marks: 50,
          date: null,
          due_date: due,
        },
      },
    ]);
    const res = await service.recentGradesWithAssessments(U, 'stu-1');
    expect(res[0].assessments?.date).toBe(due.toISOString());
    expect(res[0].subjects.code).toBeUndefined();
  });
});

describe('GradesAcademicReportsService verification', () => {
  it('BP-BLUEPRINT-0594-AC-001 passes boundary signing snapshot and appeal recovery cases independently before activation', async () => {
    const { status, cases } = await runActivationEvidence();
    const byCode = new Map(cases.map((c) => [c.code, c]));
    // Boundary, rounding, credit, scale, snapshot replay and signing cases each pass on their own.
    for (const code of [
      'FR026.boundary.integer_and_decimal',
      'FR026.rounding.declared_stage_only',
      'FR026.credits.zero_or_missing',
      'FR026.scale.missing_or_withdrawn',
      'FR026.snapshot.replay_content_address',
      'FR026.signing.historical_key_verifies',
      'FR026.signing.substitution_and_tamper_refused',
      'FR026.signing.revocation_and_supersession_state',
    ]) {
      expect(byCode.get(code)?.status).toBe('passed');
    }
    // Snapshot and appeal race families are not proven in-process; activation stays blocked.
    expect(byCode.get('FR026.snapshot.repeat_correction_race')?.status).toBe(
      'not_evidenced',
    );
    expect(
      byCode.get('FR026.appeal.identity_conflict_and_publication_race')?.status,
    ).toBe('not_evidenced');
    expect(status).toBe('blocked');
    // FR-027: every case names its recovery.
    for (const c of cases)
      expect(c.recovery.operator.length).toBeGreaterThan(0);
    // FR-026: official issuance is refused while blocked.
    await expect(assertTranscriptActivationEvidenced()).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
