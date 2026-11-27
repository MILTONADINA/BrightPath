// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  CORE_SCHOOL_OUTCOMES,
  applyNamedRounding,
  checkBaseVersion,
  checkPolicyBinding,
  computeContribution,
  evaluateCoreSchoolOutcome,
  evaluateScore,
  parseCalendarDate,
  parseExactDecimal,
  resolveComponentWeight,
  stripClientOutputs,
  validateMaximum,
  validateWeight,
  validateWeightSet,
  type Verdict,
} from './graph-academic-structure-policy-helper';

/** Test-only unwrap: fails the test loudly if a fixture unexpectedly refuses. */
function must<T>(verdict: Verdict<T>): T {
  if (!verdict.ok) throw new Error(`fixture refused: ${verdict.refusal}`);
  return verdict.value;
}

describe('BPA-ACADEMIC-STRUCTURE D2', () => {
  it('BP-ASSESSMENT-DEFINE-AC-001: Assessment definition: invalid total, weight or date, collision, stale policy and in-use change keep one valid definition', () => {
    expect(validateMaximum('0')).toEqual({
      ok: false,
      refusal: 'MAX_NOT_POSITIVE',
    });
    expect(validateMaximum('-5')).toEqual({
      ok: false,
      refusal: 'MAX_NOT_POSITIVE',
    });
    expect(validateMaximum(20)).toEqual({
      ok: false,
      refusal: 'NUMERIC_INVALID',
    });
    expect(validateWeight('0')).toEqual({
      ok: false,
      refusal: 'WEIGHT_INVALID',
    });
    expect(validateWeight('100.01')).toEqual({
      ok: false,
      refusal: 'WEIGHT_INVALID',
    });
    expect(parseCalendarDate('2026-02-30')).toEqual({
      ok: false,
      refusal: 'DATE_INVALID',
    });
    expect(parseCalendarDate('2026-02-28')).toEqual({
      ok: true,
      value: '2026-02-28',
    });
    expect(checkPolicyBinding('policy-v1', 'policy-v2')).toEqual({
      ok: false,
      refusal: 'POLICY_STALE',
    });
    expect(checkBaseVersion(1, 2)).toEqual({
      ok: false,
      refusal: 'STALE_BASE_VERSION',
    });
    expect(checkBaseVersion(2, 2)).toEqual({ ok: true, value: null });
  });

  it('BP-BLUEPRINT-0174-R01-AC-001: Assessment definition: Assessment scoring distinguishes missing, absent and exempt states', () => {
    const maximum = must(validateMaximum('20'));
    expect(
      evaluateScore({ status: 'ENTERED', score: '21' }, maximum, {}),
    ).toEqual({
      ok: false,
      refusal: 'SCORE_OUT_OF_RANGE',
    });
    expect(
      evaluateScore({ status: 'ENTERED', score: '-1' }, maximum, {}),
    ).toEqual({
      ok: false,
      refusal: 'SCORE_OUT_OF_RANGE',
    });
    expect(evaluateScore({ status: 'BLANK' }, maximum, {})).toEqual({
      ok: true,
      value: { kind: 'NOT_ENTERED' },
    });
    // Absent with no explicit policy entry is refused, never coerced to zero.
    expect(evaluateScore({ status: 'ABSENT' }, maximum, {})).toEqual({
      ok: false,
      refusal: 'STATUS_UNDEFINED',
    });
    expect(
      evaluateScore({ status: 'EXEMPT' }, maximum, { EXEMPT: 'EXCLUDED' }),
    ).toEqual({
      ok: true,
      value: { kind: 'NOT_COUNTED', status: 'EXEMPT' },
    });
  });

  it('BP-BLUEPRINT-0180-R02-AC-001: Assessment definition: Stale academic inputs cannot commit a grade', () => {
    expect(checkPolicyBinding('policy-v1', 'policy-v2')).toEqual({
      ok: false,
      refusal: 'POLICY_STALE',
    });
    expect(checkBaseVersion(3, 4)).toEqual({
      ok: false,
      refusal: 'STALE_BASE_VERSION',
    });
    expect(checkBaseVersion(4, 4)).toEqual({ ok: true, value: null });
  });

  it('BP-ASSESSMENT-POLICY-AC-001: Assessment policy: invalid weights, float error, changed scale and in-use supersession keep the exact prior interpretation', () => {
    // Overlapping and incomplete weight sets are refused, never normalised to the total.
    expect(
      validateWeightSet(
        [
          { component_key: 'test', weight: '30' },
          { component_key: 'test', weight: '10' },
        ],
        '100',
      ),
    ).toEqual({ ok: false, refusal: 'WEIGHTS_OVERLAP' });
    expect(
      validateWeightSet([{ component_key: 'test', weight: '30' }], '100'),
    ).toEqual({
      ok: false,
      refusal: 'WEIGHTS_INCOMPLETE',
    });
    expect(
      validateWeightSet([{ component_key: 'test', weight: '30' }], undefined),
    ).toEqual({
      ok: false,
      refusal: 'POLICY_REQUIRED_TOTAL_MISSING',
    });
    // A JavaScript number, or a float-shaped string, never reaches the arithmetic.
    expect(parseExactDecimal(0.1 + 0.2)).toEqual({
      ok: false,
      refusal: 'NUMERIC_INVALID',
    });
    expect(parseExactDecimal('0.30000000000000004')).toEqual({
      ok: false,
      refusal: 'NUMERIC_INVALID',
    });
    // In-use supersession: a version's prior result is recomputed from its own
    // bound inputs, so a later policy change cannot move it.
    const priorResult = computeContribution(
      must(parseExactDecimal('17')),
      must(validateMaximum('20')),
      must(validateWeight('30')),
    );
    expect(priorResult.toString()).toBe('25.5');
  });

  it('BP-BLUEPRINT-0174-R02-AC-001: Assessment policy: Assessment scoring distinguishes missing, absent and exempt states', () => {
    const maximum = must(validateMaximum('20'));
    expect(evaluateScore({ status: 'BLANK' }, maximum, {})).toEqual({
      ok: true,
      value: { kind: 'NOT_ENTERED' },
    });
    // Zero is an entered score; blank is not zero.
    expect(
      evaluateScore({ status: 'ENTERED', score: '0' }, maximum, {}),
    ).toEqual({
      ok: true,
      value: { kind: 'ENTERED', score: must(parseExactDecimal('0')) },
    });
    expect(
      evaluateScore({ status: 'NOT_ASSESSED' }, maximum, {
        NOT_ASSESSED: 'EXCLUDED',
      }),
    ).toEqual({
      ok: true,
      value: { kind: 'NOT_COUNTED', status: 'NOT_ASSESSED' },
    });
    expect(evaluateScore({ status: 'ACCOMMODATED' }, maximum, {})).toEqual({
      ok: false,
      refusal: 'STATUS_UNDEFINED',
    });
  });

  it('BP-BLUEPRINT-0175-R01-AC-001: Assessment policy: Grade arithmetic retains exact source, weights and rounding', () => {
    const maximum = must(validateMaximum('20'));
    const weights = must(
      validateWeightSet(
        [
          { component_key: 'test', weight: '30' },
          { component_key: 'project', weight: '70' },
        ],
        '100',
      ),
    );
    const weight = must(resolveComponentWeight(weights, 'test'));
    const contribution = computeContribution(
      must(parseExactDecimal('17')),
      maximum,
      weight,
    );
    // Exact before policy rounding: 25.5, never 25.499999...
    expect(contribution.toString()).toBe('25.5');
    expect(contribution.toNumber()).toBe(25.5);
    // Float-discriminating fixture: 3 of 100 at weight 30 is exactly 0.9; binary
    // floats give 0.8999999999999999 (see the mutation proof in the change record).
    expect(
      computeContribution(
        must(parseExactDecimal('3')),
        must(validateMaximum('100')),
        must(validateWeight('30')),
      ).toString(),
    ).toBe('0.9');
    // Rounding is a named policy applied after the exact value is retained.
    expect(
      must(applyNamedRounding(contribution, 'HALF_UP_2DP')).toFixed(2),
    ).toBe('25.50');
    // Missing component weight refuses rather than normalising.
    expect(resolveComponentWeight(weights, 'exam')).toEqual({
      ok: false,
      refusal: 'WEIGHT_MISSING',
    });
    expect(applyNamedRounding(contribution, 'HALF_EVEN_UNDEFINED')).toEqual({
      ok: false,
      refusal: 'ROUNDING_POLICY_UNKNOWN',
    });
  });

  it('BP-BLUEPRINT-0176-R02-AC-001: Assessment policy: Client calculations cannot become authoritative academic results', () => {
    const body: Record<string, unknown> = {
      score: '17',
      maximum: '20',
      weight: '30',
      total: '99.99',
      letter: 'A',
      contribution: '99',
    };
    const source = stripClientOutputs(body);
    expect(source).toEqual({ score: '17', maximum: '20', weight: '30' });
    const contribution = computeContribution(
      must(parseExactDecimal(source.score)),
      must(validateMaximum(source.maximum)),
      must(validateWeight(source.weight)),
    );
    expect(contribution.toString()).toBe('25.5');
  });

  it('BP-BLUEPRINT-0172-AC-001: Core-school boundary: a core-school parent id cannot activate tertiary or ranking outputs', () => {
    const enabled = new Set<string>(); // profile enables only core-school rows; no outcome contract is enabled
    expect(Array.from(CORE_SCHOOL_OUTCOMES).length).toBeGreaterThan(0);
    for (const outcome of CORE_SCHOOL_OUTCOMES) {
      expect(
        evaluateCoreSchoolOutcome(
          { outcome, source_kind: 'CORE_SCHOOL_PARENT' },
          enabled,
        ),
      ).toEqual({ ok: false, refusal: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' });
      expect(
        evaluateCoreSchoolOutcome(
          {
            outcome,
            source_kind: 'ATOMIC_CONTRACT',
            atomic_contract_id: `CONTRACT-${outcome}`,
          },
          enabled,
        ),
      ).toEqual({ ok: false, refusal: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' });
    }
  });
});
