import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { GradesAcademicStandingService } from './grades-academic-standing.service';
import { PrismaService } from '../prisma/prisma.service';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { GpaRuleService } from './gpa-rule.service';
import { applyGpaRule, type GpaRuleSourceRow } from './gpa-rule-apply.helper';
import {
  assertGpaRuleComplete,
  GPA_RULE_REQUIRED_ELEMENTS,
} from './gpa-rule-completeness.helper';
import { freezeSourceRows, gpaContentAddress } from './gpa-projection.helper';
import { CreateStandingDecisionDto } from './dto/academic-standing-decision.dto';

const U = 'user-1';
const T = 'tenant-1';

// Test fixture only (never a runtime default): the tenant scale these GPA cases assume.
const TEST_SCALE_FIXTURE = [
  { letter: 'A+', points: 4 },
  { letter: 'A', points: 4 },
  { letter: 'A-', points: 3.7 },
  { letter: 'B+', points: 3.3 },
  { letter: 'B', points: 3 },
  { letter: 'B-', points: 2.7 },
  { letter: 'C+', points: 2.3 },
  { letter: 'C', points: 2 },
  { letter: 'C-', points: 1.7 },
  { letter: 'D+', points: 1.3 },
  { letter: 'D', points: 1 },
  { letter: 'D-', points: 0.7 },
  { letter: 'E', points: 0 },
  { letter: 'F', points: 0 },
];

describe('GradesAcademicStandingService', () => {
  let service: GradesAcademicStandingService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    students: { findMany: jest.Mock; findFirst: jest.Mock };
    student_program_enrollments: { findMany: jest.Mock };
    student_course_enrollments: { findMany: jest.Mock };
    grades: { findMany: jest.Mock; groupBy: jest.Mock; aggregate: jest.Mock };
    grading_systems: { findFirst: jest.Mock; findMany: jest.Mock };
    user_roles: { findMany: jest.Mock };
    academic_standing_decisions: { findFirst: jest.Mock };
  };

  beforeEach(async () => {
    const gradingSystemsFirst = jest
      .fn()
      .mockResolvedValue({ grade_ranges: TEST_SCALE_FIXTURE });
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      students: {
        findMany: jest.fn().mockResolvedValue([{ id: 'student-row-1' }]),
        // INV-TENANCY-013: calculateGpa resolves the student in the caller scope.
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'stu-1', organization_id: 'org-a' }),
      },
      student_program_enrollments: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      student_course_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
      grades: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
        aggregate: jest.fn().mockResolvedValue({ _avg: { percentage: 0 } }),
      },
      grading_systems: {
        // loadGradeRanges reads the scale (select.grade_ranges) through the
        // findFirst stub below; resolveSchoolPassMark reads the pass mark.
        findFirst: gradingSystemsFirst,
        findMany: jest.fn(async (args: { select?: object }) => {
          if (args.select && 'grade_ranges' in args.select) {
            const row = await gradingSystemsFirst(args);
            return row ? [row] : [];
          }
          return [{ passing_score: 50, min_score: 0, max_score: 100 }];
        }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
      },
      // FR-023: standing comes from the latest decision; none recorded by default.
      academic_standing_decisions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesAcademicStandingService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(GradesAcademicStandingService);
  });

  afterEach(() => jest.clearAllMocks());

  // ---- gpaRecords / currentGpa -----------------------------------------
  it('myGpaRecords resolves the authenticated profile to its live student row', async () => {
    await service.myGpaRecords(U);

    expect(prisma.students.findMany).toHaveBeenCalledWith({
      where: { tenant_id: T, profile_id: U, deleted_at: null },
      select: { id: true },
      take: 2,
    });
    expect(prisma.student_program_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, student_id: 'student-row-1' },
      }),
    );
  });

  it('FR-023 reports no_decision standing when no decision is recorded, whatever the GPA', async () => {
    prisma.student_program_enrollments.findMany.mockResolvedValueOnce([
      { id: 'spe1', cumulative_gpa: 3.9, total_credits_earned: 90 },
    ]);
    const res = await service.gpaRecords(U, 'stu-1');
    expect(res[0].academic_standing).toBe('no_decision');
  });

  it('FR-023 standing is the latest decision, never a band derived from the cached GPA', async () => {
    prisma.academic_standing_decisions.findFirst.mockResolvedValueOnce({
      standing_code: 'probation',
    });
    prisma.student_program_enrollments.findMany.mockResolvedValueOnce([
      { id: 'spe1', cumulative_gpa: 3.9, total_credits_earned: 90 },
      { id: 'spe2', cumulative_gpa: 0.5, total_credits_earned: 10 },
    ]);
    const res = await service.gpaRecords(U, 'stu-1');
    expect(prisma.academic_standing_decisions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, student_id: 'stu-1' },
        orderBy: { decision_no: 'desc' },
      }),
    );
    expect(res.map((r) => r.academic_standing)).toEqual([
      'probation',
      'probation',
    ]);
  });

  it('gpaRecords returns [] without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.gpaRecords(U, 'stu-1')).toEqual([]);
  });

  it('gpaRecords maps program GPA rows and carries the recorded standing', async () => {
    prisma.academic_standing_decisions.findFirst.mockResolvedValueOnce({
      standing_code: 'good_standing',
    });
    prisma.student_program_enrollments.findMany.mockResolvedValueOnce([
      { id: 'spe1', cumulative_gpa: 3.9, total_credits_earned: 90 },
      { id: 'spe2', cumulative_gpa: null, total_credits_earned: null },
    ]);
    const res = await service.gpaRecords(U, 'stu-1');
    expect(prisma.student_program_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, student_id: 'stu-1' },
      }),
    );
    expect(res[0]).toEqual({
      id: 'spe1',
      gpa_type: 'cumulative',
      gpa: 3.9,
      credits: 90,
      credits_earned: 90,
      academic_standing: 'good_standing',
    });
    expect(res[1]).toMatchObject({
      gpa: 0,
      credits: 0,
      academic_standing: 'good_standing',
    });
  });

  it('currentGpa scopes to active program enrollments', async () => {
    await service.currentGpa(U, 'stu-1');
    expect(prisma.student_program_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, student_id: 'stu-1', status: 'active' },
      }),
    );
  });

  it('FR-023 mid-range and low GPAs under one decision share that decision standing', async () => {
    prisma.academic_standing_decisions.findFirst.mockResolvedValueOnce({
      standing_code: 'reduced_load',
    });
    prisma.student_program_enrollments.findMany.mockResolvedValueOnce([
      { id: 'a', cumulative_gpa: 3.6, total_credits_earned: 10 },
      { id: 'b', cumulative_gpa: 2.5, total_credits_earned: 10 },
      { id: 'c', cumulative_gpa: 1.5, total_credits_earned: 10 },
    ]);
    const res = await service.gpaRecords(U, 'stu-1');
    expect(res.map((r) => r.academic_standing)).toEqual([
      'reduced_load',
      'reduced_load',
      'reduced_load',
    ]);
  });

  it('gpaRecords returns every program enrollment beyond the old 1000-row cap', async () => {
    const rows = Array.from({ length: 1001 }, (_, index) => ({
      id: `program-enrollment-${index}`,
      cumulative_gpa: 3,
      total_credits_earned: 10,
    }));
    prisma.student_program_enrollments.findMany.mockImplementation(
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
          ? rows.findIndex((row) => row.id === cursor.id)
          : 0;
        const start = cursor ? cursorIndex + skip : 0;
        return Promise.resolve(rows.slice(start, start + take));
      },
    );

    const result = await service.gpaRecords(U, 'stu-1');

    // INV-TRUTH-004 regression: "all" records must include the 1001st row.
    expect(result).toHaveLength(1001);
    expect(result[1000].id).toBe('program-enrollment-1000');
    expect(prisma.student_program_enrollments.findMany).toHaveBeenCalledTimes(
      3,
    );
  });

  // ---- calculateGpa ----------------------------------------------------
  it('calculateGpa returns a zero result without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.calculateGpa(U, 'stu-1', {})).toEqual({
      student_id: 'stu-1',
      cumulative_gpa: 0,
      total_credits: 0,
      total_grade_points: 0,
    });
  });

  it('calculateGpa weights points by credits, skips ungradeable + zero-credit rows', async () => {
    prisma.student_course_enrollments.findMany.mockResolvedValueOnce([
      {
        grade: 'A',
        credits_earned: 3,
        semester_id: 'sem-1',
        courses: { credit_hours: 3 },
      },
      {
        grade: 'B',
        credits_earned: null,
        semester_id: 'sem-2',
        courses: { credit_hours: 4 },
      },
      {
        grade: 'W',
        credits_earned: 2,
        semester_id: 'sem-1',
        courses: { credit_hours: 2 },
      },
      {
        grade: 'C',
        credits_earned: 0,
        semester_id: 'sem-1',
        courses: { credit_hours: 0 },
      },
    ]);
    const res = await service.calculateGpa(U, 'stu-1', { termId: 'sem-1' });
    // (4*3 + 3*4) / (3+4) = 24/7 = 3.43
    expect(res).toEqual({
      student_id: 'stu-1',
      cumulative_gpa: 3.43,
      total_credits: 7,
      total_grade_points: 24,
      term_gpa: 4, // only the A (sem-1, 3 credits) counts
    });
  });

  it('calculateGpa omits term_gpa when no termId is given', async () => {
    prisma.student_course_enrollments.findMany.mockResolvedValueOnce([
      {
        grade: 'A',
        credits_earned: 2,
        semester_id: 's',
        courses: { credit_hours: 2 },
      },
    ]);
    const res = await service.calculateGpa(U, 'stu-1', {});
    expect(res).not.toHaveProperty('term_gpa');
    expect(res.cumulative_gpa).toBe(4);
  });

  it('calculateGpa rounds an exact Decimal midpoint half-up', async () => {
    prisma.student_course_enrollments.findMany.mockResolvedValueOnce([
      {
        grade: 'A',
        credits_earned: new Prisma.Decimal('1.1'),
        semester_id: 'sem-1',
        courses: { credit_hours: 1 },
      },
      {
        grade: 'A-',
        credits_earned: new Prisma.Decimal('0.1'),
        semester_id: 'sem-1',
        courses: { credit_hours: 1 },
      },
    ]);

    const res = await service.calculateGpa(U, 'stu-1', { termId: 'sem-1' });

    // (4.0×1.1 + 3.7×0.1) / 1.2 = 3.975 exactly → half-up 3.98.
    expect(res).toMatchObject({
      cumulative_gpa: 3.98,
      term_gpa: 3.98,
      total_credits: 1.2,
      total_grade_points: 4.77,
    });
  });

  it('calculateGpa yields zeros when nothing is gradeable', async () => {
    prisma.student_course_enrollments.findMany.mockResolvedValueOnce([
      {
        grade: 'W',
        credits_earned: 3,
        semester_id: 'x',
        courses: { credit_hours: 3 },
      },
    ]);
    const res = await service.calculateGpa(U, 'stu-1', { termId: 'x' });
    expect(res).toMatchObject({
      cumulative_gpa: 0,
      total_credits: 0,
      term_gpa: 0,
    });
  });

  it('calculateGpa includes course enrollments beyond the former 1000-row cap', async () => {
    const rows = Array.from({ length: 1001 }, (_, index) => ({
      id: `enrollment-${index}`,
      grade: index === 1000 ? 'F' : 'A',
      credits_earned: index === 1000 ? 999 : 1,
      semester_id: 'sem-1',
      courses: { credit_hours: 1 },
    }));
    prisma.student_course_enrollments.findMany.mockImplementation(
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
          ? rows.findIndex((row) => row.id === cursor.id)
          : 0;
        const start = cursor ? cursorIndex + skip : 0;
        return Promise.resolve(rows.slice(start, start + take));
      },
    );

    const result = await service.calculateGpa(U, 'stu-1', {});

    // INV-TRUTH-004 regression: the final 999-credit F materially changes GPA.
    expect(result).toMatchObject({
      cumulative_gpa: 2,
      total_credits: 1999,
      total_grade_points: 4000,
    });
    expect(prisma.student_course_enrollments.findMany).toHaveBeenCalledTimes(3);
  });

  // ---- performance -----------------------------------------------------
  it('performance returns the empty summary without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.performance(U, 'stu-1')).toEqual({
      average: 0,
      averageGrade: '-',
      totalSubjects: 0,
      passedSubjects: 0,
    });
  });

  it('performance returns the empty summary when there are no grades', async () => {
    expect(await service.performance(U, 'stu-1')).toMatchObject({ average: 0 });
  });

  // Route the three groupBy calls (subject / class_section / student peers) by
  // their `by` key so tests stay order-independent.
  const routeGroupBy =
    (subjects: unknown[], sections: unknown[], peers: unknown[]) =>
    ({ by }: { by: string[] }) => {
      if (by[0] === 'subject_id') return Promise.resolve(subjects);
      if (by[0] === 'class_section_id') return Promise.resolve(sections);
      return Promise.resolve(peers); // student_id (peer cohort)
    };

  it('performance computes average, pass count and class average, with no rank (FR-001)', async () => {
    // Percentage-letter assertions use the no-scale percentage path, not GPA points.
    prisma.grading_systems.findFirst.mockResolvedValue(null);
    // Per-subject averages come DB-side from groupBy(_avg), not JS reduction.
    prisma.grades.groupBy.mockImplementation(
      routeGroupBy(
        [
          { subject_id: 's1', _avg: { percentage: 70 } },
          { subject_id: 's2', _avg: { percentage: 40 } },
        ],
        [{ class_section_id: 'cs1' }],
        [
          { student_id: 'stu-1', _avg: { percentage: 60 } },
          { student_id: 'other', _avg: { percentage: 90 } },
        ],
      ),
    );
    prisma.grades.aggregate.mockResolvedValueOnce({ _avg: { percentage: 60 } });
    const res = await service.performance(U, 'stu-1');
    expect(res).toEqual({
      average: 60,
      averageGrade: 'D',
      totalSubjects: 2,
      passedSubjects: 1, // s1 (70) passes, s2 (40) fails the 50% school pass mark
      passMarkConfigured: true,
      classAverage: 75,
    });
    expect(res).not.toHaveProperty('rank');
    // Overall average + distinct counts are computed over the full set, never
    // from a capped page of raw rows.
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
  });

  it('performance handles a term filter and no peers', async () => {
    // Percentage-letter assertions use the no-scale percentage path, not GPA points.
    prisma.grading_systems.findFirst.mockResolvedValue(null);
    prisma.grades.groupBy.mockImplementation(
      routeGroupBy(
        [{ subject_id: 's1', _avg: { percentage: 50 } }],
        [{ class_section_id: 'cs1' }],
        [], // no peers
      ),
    );
    prisma.grades.aggregate.mockResolvedValueOnce({ _avg: { percentage: 50 } });
    const res = await service.performance(U, 'stu-1', 'term-9');
    // The term filter reaches BOTH the aggregate and the groupBy where clause.
    expect(prisma.grades.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ term_id: 'term-9' }),
      }),
    );
    expect(prisma.grades.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['subject_id'],
        where: expect.objectContaining({ term_id: 'term-9' }),
      }),
    );
    expect(res).toMatchObject({
      average: 50,
      averageGrade: 'E',
      passedSubjects: 1, // 50 >= the 50% school pass mark
      classAverage: undefined,
    });
    expect(res).not.toHaveProperty('rank');
  });

  it('performance aggregates the FULL set DB-side — exact distinct counts, no take cap', async () => {
    // 1200 distinct subjects would be truncated by any take:1000 page; the
    // DB-side groupBy must count every one of them.
    const subjectGroups = Array.from({ length: 1200 }, (_, i) => ({
      subject_id: `s${i}`,
      _avg: { percentage: i < 600 ? 80 : 20 }, // first 600 pass, rest fail
    }));
    prisma.grades.groupBy.mockImplementation(
      routeGroupBy(subjectGroups, [{ class_section_id: 'cs1' }], []),
    );
    prisma.grades.aggregate.mockResolvedValueOnce({ _avg: { percentage: 55 } });
    const res = await service.performance(U, 'stu-1');
    expect(res.totalSubjects).toBe(1200);
    expect(res.passedSubjects).toBe(600);
    expect(res.average).toBe(55);
    // No capped row scan, and neither the aggregate nor any groupBy carries a
    // `take` cap — the whole point of the fix.
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
    expect(prisma.grades.aggregate).toHaveBeenCalledWith(
      expect.not.objectContaining({ take: expect.anything() }),
    );
    for (const call of prisma.grades.groupBy.mock.calls) {
      expect(call[0]).toEqual(
        expect.not.objectContaining({ take: expect.anything() }),
      );
    }
  });
});

/**
 * PRODUCT-D3 trace anchors for the academic-standing service family.
 *
 * US-90.4 (BP-BLUEPRINT-0582-001): the GPA is computed only under the named,
 * versioned rule read by the real GpaRuleService. Every numerator and denominator
 * follows the rule's stated treatment (repeats, withdrawn, credit basis); a missing
 * rule or a rule that omits an element is refused naming it, never filled in.
 *
 * US-90.12 (BP-BLUEPRINT-0590-001): the standing GradesAcademicStandingService
 * reports is the learner's latest recorded decision. A cached GPA, however low or
 * high, never imposes or lifts a standing, and a decision must carry its reason,
 * programme rule, evidence, notice and appeal deadline.
 */
const ANCHOR_RULE = {
  publication_states: 'published',
  periods: 'all_terms',
  attempted_vs_earned: 'earned_credits',
  transfer: 'include',
  failed: 'include_zero',
  withdrawn: 'exclude',
  incomplete: 'exclude',
  repeats: 'latest_attempt',
  amnesty: 'none',
  programme_change: 'carry_forward',
  rounding: 'half_up_2dp',
} as const;
const ANCHOR_SCALE = [
  { letter: 'A', points: 4 },
  { letter: 'B', points: 3 },
  { letter: 'C', points: 2 },
  { letter: 'F', points: 0 },
];
const anchorRow = (
  id: string,
  grade: string,
  credits: number,
  extra: Partial<GpaRuleSourceRow> = {},
): GpaRuleSourceRow => ({
  id,
  grade,
  credits_earned: credits,
  semester_id: 's1',
  course_id: id,
  status: 'enrolled',
  courses: { credit_hours: credits },
  ...extra,
});

function ruleServiceWith(row: unknown) {
  return new GpaRuleService(
    {
      gpa_rule_versions: { findFirst: jest.fn().mockResolvedValue(row) },
    } as never,
    { logAwait: jest.fn() } as never,
  );
}

describe('GradesAcademicStandingService GPA rules', () => {
  it('BP-BLUEPRINT-0582-AC-001 applies only the named versioned GPA inclusion and credit rule and refuses missing policy', async () => {
    const rows = [
      anchorRow('r1', 'F', 3, {
        course_id: 'MATH',
        enrollment_date: '2025-01-01',
      }),
      anchorRow('r2', 'A', 3, {
        course_id: 'MATH',
        enrollment_date: '2025-09-01',
      }),
      anchorRow('w1', 'B', 3, { status: 'withdrawn' }),
      anchorRow('c1', 'C', 2, { credits_earned: 0 }),
    ];

    // Version 1 of the rule, read through the real service, is applied as stated.
    const v1 = await ruleServiceWith({
      version_no: 1,
      treatments: ANCHOR_RULE,
    }).getCurrentRule(T);
    expect(v1.version_no).toBe(1);
    const applied = applyGpaRule(rows, v1.treatments, ANCHOR_SCALE);
    // Latest MATH attempt only, withdrawn excluded, zero earned credits not counted.
    expect(applied.selected.map((r) => r.id)).toEqual(['r2']);
    expect(applied.summary).toEqual({
      cumulativeGpa: 4,
      totalCredits: 3,
      totalGradePoints: 12,
    });

    // A different named version (all attempts, withdrawn included) gives its own result.
    const v2 = assertGpaRuleComplete({
      version_no: 2,
      treatments: {
        ...ANCHOR_RULE,
        repeats: 'all_attempts',
        withdrawn: 'include',
      },
    });
    const appliedV2 = applyGpaRule(rows, v2.treatments, ANCHOR_SCALE);
    expect(appliedV2.summary).toEqual({
      cumulativeGpa: 2.33,
      totalCredits: 9,
      totalGradePoints: 21,
    });
    // The rule version is bound into the content address of what was applied.
    const frozen = freezeSourceRows(applied.selected, ANCHOR_SCALE).frozen;
    expect(
      gpaContentAddress({
        ruleVersionNo: 1,
        rule: v1.treatments,
        scale: ANCHOR_SCALE,
        source: frozen,
      }),
    ).not.toBe(
      gpaContentAddress({
        ruleVersionNo: 2,
        rule: v2.treatments,
        scale: ANCHOR_SCALE,
        source: frozen,
      }),
    );

    // No rule in force: refused, nothing assumed.
    await expect(ruleServiceWith(null).getCurrentRule(T)).rejects.toMatchObject(
      {
        response: { code: 'GPA.RULE.MISSING' },
      },
    );
    // Each omitted element is named and the calculation is refused.
    for (const element of GPA_RULE_REQUIRED_ELEMENTS) {
      const { [element]: _omitted, ...incomplete } = ANCHOR_RULE;
      await expect(
        ruleServiceWith({
          version_no: 3,
          treatments: incomplete,
        }).getCurrentRule(T),
      ).rejects.toMatchObject({
        response: { code: 'GPA.RULE.INCOMPLETE', missing: [element] },
      });
    }
    // A value outside the closed vocabulary is refused, never approximated.
    await expect(
      ruleServiceWith({
        version_no: 4,
        treatments: { ...ANCHOR_RULE, repeats: 'best_attempt' },
      }).getCurrentRule(T),
    ).rejects.toMatchObject({
      response: { code: 'GPA.RULE.INVALID_VALUE', invalid: ['repeats'] },
    });
  });
});

describe('GradesAcademicStandingService standing', () => {
  const LEARNER_USER = 'learner-user-1';
  const STUDENT = 'student-1';

  function standingEnv(
    cachedGpa: number,
    decision: { standing_code: string } | null,
  ) {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: T }),
      },
      student_program_enrollments: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'enr-1',
            cumulative_gpa: new Prisma.Decimal(cachedGpa),
            total_credits_earned: 60,
          },
        ]),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      academic_standing_decisions: {
        findFirst: jest.fn().mockResolvedValue(decision),
        create: jest.fn(),
      },
    };
    return {
      prisma,
      service: new GradesAcademicStandingService(
        prisma as unknown as PrismaService,
      ),
    };
  }

  it('BP-BLUEPRINT-0590-AC-001 keeps standing a reasoned appealable decision not imposed by a cached GPA', async () => {
    // A failing or a perfect cache with no decision: no standing is imposed or invented.
    for (const cachedGpa of [0.5, 1.9, 3.9]) {
      const env = standingEnv(cachedGpa, null);
      const records = await env.service.gpaRecords(LEARNER_USER, STUDENT, true);
      expect(records).toHaveLength(1);
      expect(records[0]).toMatchObject({
        gpa: cachedGpa,
        academic_standing: 'no_decision',
      });
      expect(
        env.prisma.academic_standing_decisions.create,
      ).not.toHaveBeenCalled();
      expect(
        env.prisma.student_program_enrollments.update,
      ).not.toHaveBeenCalled();
      expect(
        env.prisma.student_program_enrollments.updateMany,
      ).not.toHaveBeenCalled();
    }

    // The recorded decision is the standing, whatever the cache says.
    const goodDespiteLowCache = standingEnv(0.5, {
      standing_code: 'good_standing',
    });
    const [low] = await goodDespiteLowCache.service.currentGpa(
      LEARNER_USER,
      STUDENT,
      true,
    );
    expect(low.academic_standing).toBe('good_standing');
    const probationDespiteHighCache = standingEnv(3.9, {
      standing_code: 'probation',
    });
    const [high] = await probationDespiteHighCache.service.gpaRecords(
      LEARNER_USER,
      STUDENT,
      true,
    );
    expect(high.academic_standing).toBe('probation');
    // The decision read is tenant- and student-scoped, latest decision first.
    expect(
      probationDespiteHighCache.prisma.academic_standing_decisions.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, student_id: STUDENT },
        orderBy: { decision_no: 'desc' },
      }),
    );

    // A decision is reasoned and appealable; an automated GPA demand is refused.
    const automated = plainToInstance(CreateStandingDecisionDto, {
      intent_id: '3f0d6f8e-4b8a-4f4c-9a3e-1d2c3b4a5f60',
      student_id: '30000000-0000-4000-8000-000000000021',
      standing_code: 'probation',
      cumulative_gpa: 1.2,
    });
    const errors = await validate(automated, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining([
        'cumulative_gpa',
        'reason',
        'programme_rule_ref',
        'evidence_ref',
        'notice_issued_at',
        'appeal_deadline',
      ]),
    );
    const reasoned = plainToInstance(CreateStandingDecisionDto, {
      intent_id: '3f0d6f8e-4b8a-4f4c-9a3e-1d2c3b4a5f61',
      student_id: '30000000-0000-4000-8000-000000000021',
      standing_code: 'probation',
      programme_rule_ref: 'BSc-2026-rule-4',
      evidence_ref: 'senate-minute-2026-10-30',
      reason: 'Two consecutive terms below the programme minimum',
      notice_issued_at: '2026-11-01T09:00:00.000Z',
      appeal_deadline: '2026-11-15T09:00:00.000Z',
    });
    await expect(
      validate(reasoned, { whitelist: true, forbidNonWhitelisted: true }),
    ).resolves.toEqual([]);
  });
});
