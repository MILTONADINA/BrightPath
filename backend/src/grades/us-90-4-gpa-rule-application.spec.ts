import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { applyGpaRule, type GpaRuleSourceRow } from './gpa-rule-apply.helper';
import {
  assertGpaRuleComplete,
  GpaRuleError,
} from './gpa-rule-completeness.helper';
import { GpaProjectionService } from './gpa-projection.service';
import { GpaProjectionController } from './gpa-projection.controller';
import { GpaRuleService } from './gpa-rule.service';
import { GpaProjectionDto } from './dto/gpa-projection.dto';
import { ActivateGpaRuleDto } from './dto/gpa-rule.dto';
import { gradeStaffSchoolWhere } from './grades-read-authorization.helper';
import { loadCompleteGpaRows } from './grades-complete-read.helper';

jest.mock('./grades-read-authorization.helper', () => ({
  gradeStaffSchoolWhere: jest.fn(),
}));
jest.mock('./grades-complete-read.helper', () => ({
  ...jest.requireActual('./grades-complete-read.helper'),
  loadCompleteGpaRows: jest.fn(),
}));

/**
 * US-90.4 (BP-BLUEPRINT-0582-AC-001, requirement BP-BLUEPRINT-0582-001): the GPA
 * follows the named, versioned rule exactly; a missing or unknown treatment refuses
 * the calculation and nothing is guessed. Exercised through applyGpaRule, the
 * projection service and the rule service.
 */

const TENANT = 'tenant-A';
const USER = 'registrar-1';
const STUDENT = '40000000-0000-4000-8000-000000000001';
const INTENT = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f70819204';
const RULE_INTENT = '8b9c0d1e-2f3a-4b4c-8d5e-6f7081920315';

const SCALE = [
  { letter: 'A', points: 4 },
  { letter: 'B', points: 3 },
];

const TREATMENTS = {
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
};

const row = (
  id: string,
  courseId: string,
  grade: string,
  creditsEarned: number,
  extra: Partial<GpaRuleSourceRow> = {},
): GpaRuleSourceRow => ({
  id,
  grade,
  credits_earned: new Prisma.Decimal(creditsEarned),
  semester_id: 'sem-1',
  course_id: courseId,
  status: 'enrolled',
  enrollment_date: '2025-01-01',
  created_at: '2025-01-01T00:00:00Z',
  courses: { credit_hours: creditsEarned },
  ...extra,
});

describe('US-90.4 GPA follows the named rule exactly', () => {
  it('US-90.4 repeats: latest_attempt keeps one attempt per course, all_attempts keeps both', () => {
    const rows = [
      row('r-1', 'course-x', 'B', 3, { enrollment_date: '2025-01-01' }),
      row('r-2', 'course-x', 'A', 3, { enrollment_date: '2025-06-01' }),
    ];
    const latest = applyGpaRule(rows, TREATMENTS, SCALE);
    expect(latest.summary).toEqual({
      cumulativeGpa: 4,
      totalCredits: 3,
      totalGradePoints: 12,
    });
    expect(latest.selected.map((r) => r.id)).toEqual(['r-2']);

    const all = applyGpaRule(
      rows,
      { ...TREATMENTS, repeats: 'all_attempts' },
      SCALE,
    );
    expect(all.summary).toEqual({
      cumulativeGpa: 3.5,
      totalCredits: 6,
      totalGradePoints: 21,
    });
  });

  it('US-90.4 attempted versus earned credits change the numerator and denominator as declared', () => {
    const rows = [
      row('a-1', 'c-1', 'A', 2, { courses: { credit_hours: 3 } }),
      row('a-2', 'c-2', 'B', 3, { courses: { credit_hours: 3 } }),
    ];
    const earned = applyGpaRule(rows, TREATMENTS, SCALE);
    expect(earned.summary.cumulativeGpa).toBe(3.4);
    expect(earned.summary.totalCredits).toBe(5);

    const attempted = applyGpaRule(
      rows,
      { ...TREATMENTS, attempted_vs_earned: 'attempted_credits' },
      SCALE,
    );
    expect(attempted.summary.cumulativeGpa).toBe(3.5);
    expect(attempted.summary.totalCredits).toBe(6);
  });

  it('US-90.4 withdrawn rows follow the stated treatment: exclude removes them, include counts them', () => {
    const rows = [
      row('w-1', 'c-1', 'A', 3, { status: 'withdrawn' }),
      row('w-2', 'c-2', 'B', 3),
    ];
    expect(applyGpaRule(rows, TREATMENTS, SCALE).summary).toEqual({
      cumulativeGpa: 3,
      totalCredits: 3,
      totalGradePoints: 9,
    });
    expect(
      applyGpaRule(rows, { ...TREATMENTS, withdrawn: 'include' }, SCALE)
        .summary,
    ).toEqual({ cumulativeGpa: 3.5, totalCredits: 6, totalGradePoints: 21 });
  });

  it('US-90.4 a second rule version recalculates with its own numerator and denominator, rounded half-up at 2dp', () => {
    const rows = [
      row('q-1', 'c-1', 'A', 1),
      row('q-2', 'c-2', 'B', 2),
      row('q-3', 'c-3', 'A', 3, { status: 'withdrawn' }),
    ];
    const first = applyGpaRule(rows, TREATMENTS, SCALE);
    expect(first.summary).toEqual({
      cumulativeGpa: 3.33,
      totalCredits: 3,
      totalGradePoints: 10,
    });
    const second = applyGpaRule(
      rows,
      { ...TREATMENTS, withdrawn: 'include' },
      SCALE,
    );
    expect(second.summary).toEqual({
      cumulativeGpa: 3.67,
      totalCredits: 6,
      totalGradePoints: 22,
    });
  });
});

describe('US-90.4 a missing or unknown policy element refuses instead of guessing', () => {
  const setup = (stored: Record<string, unknown> | null) => {
    (gradeStaffSchoolWhere as jest.Mock).mockResolvedValue({
      students: { school_id: 'school-1' },
    });
    (loadCompleteGpaRows as jest.Mock).mockResolvedValue([
      {
        id: 'r-1',
        grade: 'A',
        credits_earned: new Prisma.Decimal(3),
        semester_id: 'sem-1',
        course_id: 'course-x',
        status: 'enrolled',
        enrollment_date: '2025-01-01',
        created_at: null,
        courses: { credit_hours: 3 },
      },
    ]);
    const tx = {
      gpa_projections: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'proj-new' }),
      },
    };
    const prisma = {
      student_program_enrollments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }),
      },
      gpa_rule_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            stored ? { version_no: 1, treatments: stored } : null,
          ),
      },
      gpa_projections: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      grading_scale_versions: {
        findFirst: jest.fn().mockResolvedValue({
          version_no: 1,
          spec: {
            bands: SCALE.map(({ letter, points }) => ({
              label: letter,
              points: String(points),
            })),
          },
        }),
      },
      $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const rules = new GpaRuleService(prisma as never, audit as never);
    const service = new GpaProjectionService(
      prisma as never,
      audit as never,
      rules,
    );
    const controller = new GpaProjectionController(service);
    return { service, controller, tx };
  };

  it('US-90.4 a stored rule with no repeat treatment refuses the calculation naming repeats and writes nothing', async () => {
    const withoutRepeats: Record<string, unknown> = { ...TREATMENTS };
    delete withoutRepeats.repeats;
    const { service, tx } = setup(withoutRepeats);
    const error = await service
      .publish(TENANT, USER, STUDENT, { intent_id: INTENT } as GpaProjectionDto)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'GPA.RULE.INCOMPLETE',
        missing: ['repeats'],
      },
    );
    expect(tx.gpa_projections.create).not.toHaveBeenCalled();
  });

  it('US-90.4 a stored rule with a value outside the closed vocabulary refuses the calculation', async () => {
    const { service, tx } = setup({ ...TREATMENTS, repeats: 'replace' });
    const error = await service
      .publish(TENANT, USER, STUDENT, { intent_id: INTENT } as GpaProjectionDto)
      .catch((e: unknown) => e);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'GPA.RULE.INVALID_VALUE',
        invalid: ['repeats'],
      },
    );
    expect(tx.gpa_projections.create).not.toHaveBeenCalled();
  });

  it('US-90.4 an activated rule with an unknown value is refused at write and stores nothing', async () => {
    const create = jest.fn();
    const rules = new GpaRuleService(
      {
        $transaction: jest.fn((fn: (t: unknown) => Promise<unknown>) =>
          fn({ gpa_rule_versions: { findFirst: jest.fn(), create } }),
        ),
        gpa_rule_versions: { findFirst: jest.fn().mockResolvedValue(null) },
      } as never,
      { logAwait: jest.fn() } as never,
    );
    await expect(
      rules.activateRuleVersion(TENANT, USER, {
        intent_id: RULE_INTENT,
        treatments: { ...TREATMENTS, repeats: 'replace' },
      } as ActivateGpaRuleDto),
    ).rejects.toMatchObject({
      response: { code: 'GPA.RULE.INVALID_VALUE', invalid: ['repeats'] },
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('US-90.4 publishes the projection under the named rule, so a repeat is counted once', async () => {
    const { service, tx } = setup(TREATMENTS);
    const source = [
      {
        id: 'r-1',
        grade: 'B',
        credits_earned: new Prisma.Decimal(3),
        semester_id: 'sem-1',
        course_id: 'course-x',
        status: 'enrolled',
        enrollment_date: '2025-01-01',
        created_at: null,
        courses: { credit_hours: 3 },
      },
      {
        id: 'r-2',
        grade: 'A',
        credits_earned: new Prisma.Decimal(3),
        semester_id: 'sem-1',
        course_id: 'course-x',
        status: 'enrolled',
        enrollment_date: '2025-06-01',
        created_at: null,
        courses: { credit_hours: 3 },
      },
    ];
    // FR-027: publish freezes the source, then re-freezes it before appending;
    // an unchanged source is read identically both times.
    const readsBefore = (loadCompleteGpaRows as jest.Mock).mock.calls.length;
    (loadCompleteGpaRows as jest.Mock)
      .mockResolvedValueOnce(source)
      .mockResolvedValueOnce(source);
    await service.publish(TENANT, USER, STUDENT, {
      intent_id: INTENT,
    } as GpaProjectionDto);
    expect((loadCompleteGpaRows as jest.Mock).mock.calls.length).toBe(
      readsBefore + 2,
    );
    const data = tx.gpa_projections.create.mock.calls[0][0].data;
    expect(Number(data.gpa)).toBe(4);
    expect(Number(data.total_credits)).toBe(3);
    expect(data.source_count).toBe(1);
  });
});

describe('BP-BLUEPRINT-0582-001 FR-007 each numerator and denominator follows the exact rule version', () => {
  it('BP-BLUEPRINT-0582-001 FR-007 fractional credits weight the numerator and denominator exactly; zero-credit rows are outside both', () => {
    const rows = [
      row('f-1', 'c-1', 'A', 1.5),
      row('f-2', 'c-2', 'B', 3),
      row('f-3', 'c-3', 'A', 0),
    ];
    const result = applyGpaRule(rows, TREATMENTS, SCALE);
    expect(result.summary).toEqual({
      cumulativeGpa: 3.33,
      totalCredits: 4.5,
      totalGradePoints: 15,
    });
    expect(result.selected.map((r) => r.id)).toEqual(['f-1', 'f-2']);
  });

  it('BP-BLUEPRINT-0582-001 FR-007 all_attempts keeps every repeat in numerator and denominator while latest_attempt keeps one', () => {
    const rows = [
      row('p-1', 'c-1', 'B', 3, { enrollment_date: '2025-01-01' }),
      row('p-2', 'c-1', 'A', 3, { enrollment_date: '2025-06-01' }),
    ];
    const all = applyGpaRule(
      rows,
      { ...TREATMENTS, repeats: 'all_attempts' },
      SCALE,
    );
    expect(all.summary).toEqual({
      cumulativeGpa: 3.5,
      totalCredits: 6,
      totalGradePoints: 21,
    });
    const latest = applyGpaRule(rows, TREATMENTS, SCALE);
    expect(latest.summary).toEqual({
      cumulativeGpa: 4,
      totalCredits: 3,
      totalGradePoints: 12,
    });
  });

  it('BP-BLUEPRINT-0582-001 FR-007 a letter the scale does not map stays out of the denominator and is still surfaced in selected for refusal', () => {
    const rows = [row('u-1', 'c-1', 'A', 3), row('u-2', 'c-2', 'Z', 3)];
    const result = applyGpaRule(rows, TREATMENTS, SCALE);
    expect(result.summary.totalCredits).toBe(3);
    expect(result.summary.cumulativeGpa).toBe(4);
    expect(result.selected.map((r) => r.id)).toEqual(['u-1', 'u-2']);
  });

  it('BP-BLUEPRINT-0582-001 FR-007 a rule stating an element value the data cannot honour is refused, never approximated', () => {
    const refuse = (patch: Record<string, string>) => {
      try {
        assertGpaRuleComplete({
          version_no: 1,
          treatments: { ...TREATMENTS, ...patch } as never,
        });
        return null;
      } catch (e) {
        return e as GpaRuleError;
      }
    };
    expect(refuse({})).toBeNull();
    expect(refuse({ failed: 'exclude' })?.code).toBe('GPA.RULE.INVALID_VALUE');
    expect(refuse({ amnesty: 'first_year' })?.missing).toEqual(['amnesty']);
    expect(refuse({ periods: 'last_year' })?.missing).toEqual(['periods']);
  });
});

describe('BP-BLUEPRINT-0582-001 US-90.4 repeated, transferred, withdrawn and incomplete courses follow the named rule', () => {
  const rows = [
    row('r-1', 'c-1', 'B', 3, { enrollment_date: '2025-01-01' }),
    row('r-2', 'c-1', 'A', 3, { enrollment_date: '2025-06-01' }),
    row('t-1', 'c-2', 'B', 3, { status: 'transferred' }),
    row('w-1', 'c-3', 'B', 3, { status: 'withdrawn' }),
    row('i-1', 'c-4', null as never, 3),
  ];

  it('BP-BLUEPRINT-0582-001 US-90.4 rule v1 and rule v2 give their own numerator and denominator for the same learner, and an incomplete course counts under neither', () => {
    const v1 = applyGpaRule(rows, TREATMENTS, SCALE);
    expect(v1.summary).toEqual({
      cumulativeGpa: 3.5,
      totalCredits: 6,
      totalGradePoints: 21,
    });
    expect(v1.selected.map((r) => r.id).sort()).toEqual(['r-2', 't-1']);

    const v2 = applyGpaRule(
      rows,
      {
        ...TREATMENTS,
        repeats: 'all_attempts',
        withdrawn: 'include',
        attempted_vs_earned: 'attempted_credits',
      },
      SCALE,
    );
    expect(v2.summary).toEqual({
      cumulativeGpa: 3.25,
      totalCredits: 12,
      totalGradePoints: 39,
    });
    expect(v2.selected.map((r) => r.id).sort()).toEqual([
      'r-1',
      'r-2',
      't-1',
      'w-1',
    ]);
    expect(v2.selected.map((r) => r.id)).not.toContain('i-1');
  });

  it('BP-BLUEPRINT-0582-001 US-90.4 a rule with no repeat treatment is refused naming repeats, so a repeated course is neither included nor excluded by guess', () => {
    const { repeats: _omitted, ...withoutRepeats } = TREATMENTS;
    let caught: unknown;
    try {
      assertGpaRuleComplete({
        version_no: 1,
        treatments: withoutRepeats as never,
      });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(GpaRuleError);
    expect((caught as GpaRuleError).missing).toEqual(['repeats']);
  });
});
