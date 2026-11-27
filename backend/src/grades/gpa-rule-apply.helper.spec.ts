import { applyGpaRule, type GpaRuleSourceRow } from './gpa-rule-apply.helper';

const scale = [
  { letter: 'A', points: 4 },
  { letter: 'B', points: 3 },
  { letter: 'C', points: 2 },
];
const row = (
  id: string,
  over: Partial<GpaRuleSourceRow> = {},
): GpaRuleSourceRow => ({
  id,
  grade: 'A',
  credits_earned: 3,
  semester_id: 's1',
  course_id: id,
  status: 'completed',
  enrollment_date: '2026-01-01',
  created_at: '2026-01-01',
  courses: { credit_hours: 4 },
  ...over,
});

describe('applyGpaRule', () => {
  it('weights points by earned credits and rounds half up to two places', () => {
    const out = applyGpaRule(
      [
        row('a', { grade: 'A', credits_earned: 3 }),
        row('b', { grade: 'B', credits_earned: 2 }),
      ],
      {},
      scale,
    );
    expect(out.summary).toEqual({
      cumulativeGpa: 3.6,
      totalCredits: 5,
      totalGradePoints: 18,
    });
    expect(out.selected.map((r) => r.id)).toEqual(['a', 'b']);
  });

  it('uses attempted credit hours when the rule says attempted_credits', () => {
    const out = applyGpaRule(
      [row('a', { credits_earned: 1 })],
      { attempted_vs_earned: 'attempted_credits' },
      scale,
    );
    expect(out.summary.totalCredits).toBe(4);
  });

  it('falls back to course credit hours when earned credits are absent', () => {
    const out = applyGpaRule([row('a', { credits_earned: null })], {}, scale);
    expect(out.summary.totalCredits).toBe(4);
  });

  it('excludes withdrawn rows only when the rule says exclude', () => {
    const rows = [row('a'), row('w', { status: 'withdrawn' })];
    expect(
      applyGpaRule(rows, { withdrawn: 'exclude' }, scale).selected.map(
        (r) => r.id,
      ),
    ).toEqual(['a']);
    expect(applyGpaRule(rows, {}, scale).selected).toHaveLength(2);
  });

  it('skips rows without a grade or without positive credits', () => {
    const out = applyGpaRule(
      [
        row('nogr', { grade: null }),
        row('zero', { credits_earned: 0, courses: null }),
        row('ok'),
      ],
      {},
      scale,
    );
    expect(out.selected.map((r) => r.id)).toEqual(['ok']);
  });

  it('selects an unmapped letter for the caller to refuse but does not count it', () => {
    const out = applyGpaRule([row('x', { grade: 'Z' }), row('a')], {}, scale);
    expect(out.selected.map((r) => r.id)).toEqual(['x', 'a']);
    expect(out.summary).toEqual({
      cumulativeGpa: 4,
      totalCredits: 3,
      totalGradePoints: 12,
    });
    expect(applyGpaRule([row('x')], {}, null).summary).toEqual({
      cumulativeGpa: 0,
      totalCredits: 0,
      totalGradePoints: 0,
    });
  });

  describe('latest_attempt repeats', () => {
    const treat = { repeats: 'latest_attempt' };
    const attempts = (
      a: Partial<GpaRuleSourceRow>,
      b: Partial<GpaRuleSourceRow>,
    ) => [
      row('first', { course_id: 'c1', ...a }),
      row('second', { course_id: 'c1', ...b }),
    ];

    it('keeps the later enrolment', () => {
      const out = applyGpaRule(
        attempts(
          { enrollment_date: '2026-01-01', grade: 'C' },
          { enrollment_date: '2026-06-01', grade: 'A' },
        ),
        treat,
        scale,
      );
      expect(out.selected.map((r) => r.id)).toEqual(['second']);
      expect(
        applyGpaRule(
          attempts(
            { enrollment_date: '2026-06-01' },
            { enrollment_date: '2026-01-01' },
          ),
          treat,
          scale,
        ).selected.map((r) => r.id),
      ).toEqual(['first']);
    });
    it('breaks an enrolment tie by creation time', () => {
      expect(
        applyGpaRule(
          attempts({ created_at: '2026-01-02' }, { created_at: '2026-01-01' }),
          treat,
          scale,
        ).selected.map((r) => r.id),
      ).toEqual(['first']);
      expect(
        applyGpaRule(
          attempts({ created_at: '2026-01-01' }, { created_at: '2026-01-02' }),
          treat,
          scale,
        ).selected.map((r) => r.id),
      ).toEqual(['second']);
    });
    it('breaks a full tie by id and treats missing or invalid dates as zero', () => {
      expect(
        applyGpaRule(attempts({}, {}), treat, scale).selected.map((r) => r.id),
      ).toEqual(['second']);
      expect(
        applyGpaRule(
          attempts(
            { enrollment_date: null, created_at: 'nope' },
            { enrollment_date: undefined, created_at: null },
          ),
          treat,
          scale,
        ).selected.map((r) => r.id),
      ).toEqual(['second']);
    });
    it('keys by row id when there is no course id, so unrelated rows both stay', () => {
      const out = applyGpaRule(
        [row('a', { course_id: null }), row('b', { course_id: null })],
        treat,
        scale,
      );
      expect(out.selected).toHaveLength(2);
    });
    it('keeps one attempt per course', () => {
      const out = applyGpaRule(
        [
          row('a', { course_id: 'c1' }),
          row('b', { course_id: 'c2' }),
          row('c', { course_id: 'c1', enrollment_date: '2027-01-01' }),
        ],
        treat,
        scale,
      );
      expect(out.selected.map((r) => r.id).sort()).toEqual(['b', 'c']);
    });
  });
});
