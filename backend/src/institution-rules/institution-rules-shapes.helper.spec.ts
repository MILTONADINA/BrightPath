import { DomainException } from '../common/errors/domain.exception';
import {
  assertCurriculumRule,
  missingCurriculumElements,
} from './institution-rules-curriculum-shape.helper';
import {
  assertCompositionRule,
  assertVocabulary,
  decimalOf,
  ruleInvalid,
  storedCompetencies,
  storedResultTerms,
} from './institution-rules-shapes.helper';

const invalid = (fn: () => unknown, msg?: string) => {
  expect(fn).toThrow(DomainException);
  if (msg) expect(fn).toThrow(msg);
};

describe('decimalOf / ruleInvalid', () => {
  it('parses trimmed exact decimals', () => {
    expect(decimalOf(' 12.50 ', 'f').toString()).toBe('12.5');
    expect(decimalOf('-3', 'f').isNegative()).toBe(true);
  });
  it('rejects non-strings and malformed numbers with the field named', () => {
    for (const bad of [5, null, undefined, 'abc', '1e3', '.5', '']) {
      invalid(
        () => decimalOf(bad, 'field_x'),
        'field_x must be a decimal string',
      );
    }
  });
  it('ruleInvalid throws INSTITUTION_RULE_INVALID with details', () => {
    try {
      ruleInvalid('nope', { a: 1 });
      fail('expected throw');
    } catch (e) {
      expect(e).toBeInstanceOf(DomainException);
      expect((e as DomainException).getResponse()).toMatchObject({
        details: { a: 1 },
      });
    }
  });
});

describe('assertVocabulary', () => {
  const comp = (c: string) => ({
    code: c,
    title: 't',
    status: 'active' as const,
  });
  it('accepts unique codes and terms', () => {
    expect(() =>
      assertVocabulary([comp('a'), comp('b')], [{ term: 'P', label: 'Pass' }]),
    ).not.toThrow();
  });
  it('rejects empty lists and duplicates', () => {
    invalid(
      () => assertVocabulary([], [{ term: 'P', label: 'p' }]),
      'needs competencies',
    );
    invalid(() => assertVocabulary([comp('a')], []), 'needs competencies');
    invalid(
      () =>
        assertVocabulary([comp('a'), comp('a')], [{ term: 'P', label: 'p' }]),
      'competencies.code must be unique',
    );
    invalid(
      () =>
        assertVocabulary(
          [comp('a')],
          [
            { term: 'P', label: 'p' },
            { term: 'P', label: 'q' },
          ],
        ),
      'result_terms.term must be unique',
    );
  });
});

describe('stored vocabulary readers', () => {
  it('round-trips valid JSON', () => {
    const c = [{ code: 'a', title: 't', status: 'retired' }];
    const t = [{ term: 'P', label: 'Pass' }];
    expect(storedCompetencies(c)).toEqual(c);
    expect(storedResultTerms(t)).toEqual(t);
  });
  it('rejects malformed stored data', () => {
    invalid(() => storedCompetencies('x'), 'malformed');
    invalid(() => storedCompetencies([null]), 'malformed');
    invalid(
      () => storedCompetencies([{ code: 'a', title: 't', status: 'weird' }]),
      'malformed',
    );
    invalid(
      () => storedCompetencies([{ code: 1, title: 't', status: 'active' }]),
      'malformed',
    );
    invalid(() => storedResultTerms({}), 'malformed');
    invalid(() => storedResultTerms([[]]), 'malformed');
    invalid(() => storedResultTerms([{ term: 'P' }]), 'malformed');
  });
});

describe('assertCompositionRule', () => {
  const vocab = [
    { term: 'COMPETENT', label: 'c' },
    { term: 'NOT_YET', label: 'n' },
  ];
  const rule = (over: Record<string, unknown> = {}) => ({
    operator: 'all_of',
    components: [
      { evidence: 'theory', satisfying_terms: ['COMPETENT'] },
      { evidence: 'practical', minimum_score: '40', maximum_score: '100' },
    ],
    award_term: 'COMPETENT',
    not_awarded_term: 'NOT_YET',
    ...over,
  });

  it('accepts a complete rule bound to the vocabulary and returns it', () => {
    const r = rule();
    expect(assertCompositionRule(r, vocab)).toBe(r);
  });
  it.each([
    ['null rule', null],
    ['bad operator', rule({ operator: 'xor' })],
    ['no components array', rule({ components: 'x' })],
    ['empty components', rule({ components: [] })],
    ['missing award_term', rule({ award_term: undefined })],
    ['non-string not_awarded_term', rule({ not_awarded_term: 3 })],
  ])('refuses an incomplete rule: %s', (_n, r) => {
    invalid(() => assertCompositionRule(r, vocab), 'incomplete');
  });
  it('refuses unknown or duplicated evidence kinds', () => {
    invalid(
      () =>
        assertCompositionRule(
          rule({
            components: [{ evidence: 'oral', satisfying_terms: ['COMPETENT'] }],
          }),
          vocab,
        ),
      'Unknown composition evidence',
    );
    invalid(
      () =>
        assertCompositionRule(
          rule({
            components: [
              { evidence: 'theory', satisfying_terms: ['COMPETENT'] },
              { evidence: 'theory', satisfying_terms: ['COMPETENT'] },
            ],
          }),
          vocab,
        ),
      'components.evidence must be unique',
    );
  });
  it('requires either terms or a score range, never both or neither', () => {
    invalid(
      () =>
        assertCompositionRule(
          rule({ components: [{ evidence: 'theory' }] }),
          vocab,
        ),
      'either satisfying_terms or a score range',
    );
    invalid(
      () =>
        assertCompositionRule(
          rule({
            components: [
              {
                evidence: 'theory',
                satisfying_terms: ['COMPETENT'],
                minimum_score: '1',
              },
            ],
          }),
          vocab,
        ),
      'either satisfying_terms or a score range',
    );
  });
  it('terms must exist in the bound vocabulary and be non-empty', () => {
    invalid(
      () =>
        assertCompositionRule(
          rule({
            components: [{ evidence: 'theory', satisfying_terms: ['GHOST'] }],
          }),
          vocab,
        ),
      'bound vocabulary',
    );
    invalid(
      () =>
        assertCompositionRule(
          rule({ components: [{ evidence: 'theory', satisfying_terms: [] }] }),
          vocab,
        ),
      'bound vocabulary',
    );
  });
  it('score range needs both decimals and min <= max', () => {
    invalid(
      () =>
        assertCompositionRule(
          rule({ components: [{ evidence: 'theory', minimum_score: '50' }] }),
          vocab,
        ),
      'maximum_score must be a decimal',
    );
    invalid(
      () =>
        assertCompositionRule(
          rule({
            components: [
              { evidence: 'theory', minimum_score: '90', maximum_score: '10' },
            ],
          }),
          vocab,
        ),
      'must not exceed',
    );
  });
  it('award terms must come from the vocabulary and differ', () => {
    invalid(
      () => assertCompositionRule(rule({ award_term: 'GHOST' }), vocab),
      'Award terms must come',
    );
    invalid(
      () => assertCompositionRule(rule({ not_awarded_term: 'GHOST' }), vocab),
      'Award terms must come',
    );
    invalid(
      () =>
        assertCompositionRule(rule({ not_awarded_term: 'COMPETENT' }), vocab),
      'must differ',
    );
  });
});

describe('curriculum shape', () => {
  const full = () => ({
    duration: { value: ' 2 ', unit: 'years' },
    credit: { system: ' ECTS ', total_required: '120', unit_label: ' cr ' },
    grading: {
      scale_name: ' S ',
      bands: [
        { label: ' A ', minimum: '50', maximum: '100', passing: true },
        { label: 'F', minimum: '0', maximum: '49.99', passing: false },
      ],
    },
    practical: { required: true, minimum_hours: 40 },
    attachment: { required: false, minimum_weeks: 9 },
  });

  it('names every missing element and inner field', () => {
    expect(missingCurriculumElements({})).toEqual([
      'duration',
      'credit',
      'grading',
      'practical',
      'attachment',
    ]);
    expect(
      missingCurriculumElements({
        duration: {},
        credit: { system: ' ' },
        grading: { bands: [] },
        practical: {},
        attachment: {},
      }),
    ).toEqual([
      'duration.value',
      'duration.unit',
      'credit.system',
      'credit.total_required',
      'credit.unit_label',
      'grading.scale_name',
      'grading.bands',
      'practical.required',
      'attachment.required',
    ]);
    expect(
      missingCurriculumElements({
        ...full(),
        practical: { required: true, minimum_hours: 0 },
        attachment: { required: true, minimum_weeks: 1.5 },
      }),
    ).toEqual(['practical.minimum_hours', 'attachment.minimum_weeks']);
    expect(
      missingCurriculumElements({
        ...full(),
        grading: { scale_name: 'S', bands: 'x' },
      }),
    ).toEqual(['grading.bands']);
    expect(missingCurriculumElements(full())).toEqual([]);
  });

  it('incomplete rule is a 422 INCOMPLETE listing what is missing', () => {
    try {
      assertCurriculumRule({});
      fail('expected throw');
    } catch (e) {
      expect(e).toBeInstanceOf(DomainException);
      expect((e as DomainException).getResponse()).toMatchObject({
        details: {
          missing: ['duration', 'credit', 'grading', 'practical', 'attachment'],
        },
      });
    }
  });

  it('normalises a complete rule: trims text, nulls optional minimums when not required', () => {
    expect(assertCurriculumRule(full())).toEqual({
      duration: { value: '2', unit: 'years' },
      credit: { system: 'ECTS', total_required: '120', unit_label: 'cr' },
      grading: {
        scale_name: 'S',
        bands: [
          { label: 'A', minimum: '50', maximum: '100', passing: true },
          { label: 'F', minimum: '0', maximum: '49.99', passing: false },
        ],
      },
      practical: { required: true, minimum_hours: 40 },
      attachment: { required: false, minimum_weeks: null },
    });
    const r = assertCurriculumRule({
      ...full(),
      practical: { required: false, minimum_hours: 5 },
    });
    expect(r.practical).toEqual({ required: false, minimum_hours: null });
  });

  it('refuses inconsistent values', () => {
    invalid(
      () =>
        assertCurriculumRule({
          ...full(),
          duration: { value: '1', unit: 'eons' },
        }),
      'Unknown duration unit',
    );
    invalid(
      () =>
        assertCurriculumRule({
          ...full(),
          duration: { value: '0', unit: 'years' },
        }),
      'must be positive',
    );
    invalid(
      () =>
        assertCurriculumRule({
          ...full(),
          duration: { value: 'x', unit: 'years' },
        }),
      'decimal string',
    );
    invalid(
      () =>
        assertCurriculumRule({
          ...full(),
          credit: { system: 's', total_required: '-1', unit_label: 'u' },
        }),
      'must not be negative',
    );
  });

  it('refuses malformed, duplicate and overlapping grade bands', () => {
    const band = (
      label: unknown,
      minimum: string,
      maximum: string,
      passing: unknown = true,
    ) => ({ label, minimum, maximum, passing });
    const g = (bands: unknown[]) => ({
      ...full(),
      grading: { scale_name: 'S', bands },
    });
    invalid(
      () => assertCurriculumRule(g([band('', '0', '1')])),
      'label and a passing flag',
    );
    invalid(
      () => assertCurriculumRule(g([band('A', '0', '1', 'yes')])),
      'label and a passing flag',
    );
    invalid(
      () => assertCurriculumRule(g([band('A', '9', '1')])),
      'minimum exceeds',
    );
    invalid(
      () => assertCurriculumRule(g([band('A', '0', '1'), band('A', '2', '3')])),
      'unique',
    );
    invalid(
      () =>
        assertCurriculumRule(g([band('A', '0', '10'), band('B', '10', '20')])),
      'must not overlap',
    );
    expect(() =>
      assertCurriculumRule(g([band('B', '11', '20'), band('A', '0', '10')])),
    ).not.toThrow();
  });
});
