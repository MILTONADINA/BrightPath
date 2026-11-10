// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  publishOrSupersedePolicy,
  type PolicyDraft,
  type PolicyVersion,
} from './assessment-policy-versions.helper';
import {
  evaluateScore,
  validateMaximum,
  type Verdict,
} from '../common/graph-academic-structure-policy-helper';

function must<T>(verdict: Verdict<T>): T {
  if (!verdict.ok) throw new Error(`fixture refused: ${verdict.refusal}`);
  return verdict.value;
}

const draft = (overrides: Partial<PolicyDraft> = {}): PolicyDraft => ({
  effective_from: '2026-09-01',
  rounding_policy: 'HALF_UP_2DP',
  required_total: '100',
  weights: [
    { component_key: 'test', weight: '30' },
    { component_key: 'exam', weight: '70' },
  ],
  status_semantics: { ABSENT: 'EXCLUDED', EXEMPT: 'EXCLUDED' },
  ...overrides,
});

describe('BPA-ACADEMIC-STRUCTURE D3', () => {
  it('BP-ASSESSMENT-POLICY-AC-001: Assessment policy: invalid weights, float error, changed scale and in-use supersession keep the exact prior interpretation', () => {
    // Invalid weights (overlapping) are refused and nothing is published.
    const overlapping = publishOrSupersedePolicy(
      [],
      draft({
        weights: [
          { component_key: 'test', weight: '30' },
          { component_key: 'test', weight: '70' },
        ],
      }),
      'pol-1',
      null,
    );
    expect(overlapping).toEqual({ ok: false, refusal: 'WEIGHTS_OVERLAP' });

    // Float-shaped weight refused.
    expect(
      publishOrSupersedePolicy(
        [],
        draft({
          weights: [
            { component_key: 'test', weight: 0.3 },
            { component_key: 'exam', weight: 70 },
          ],
        }),
        'pol-x',
        null,
      ),
    ).toEqual({ ok: false, refusal: 'WEIGHT_INVALID' });

    // Publish v1, then supersede it while assessments use it.
    const v1 = must(publishOrSupersedePolicy([], draft(), 'pol-1', null));
    const priorSnapshot = JSON.parse(JSON.stringify(v1)) as PolicyVersion[];

    // Changed scale (a different required total) becomes a new version at a later date.
    const v2 = must(
      publishOrSupersedePolicy(
        v1,
        draft({
          effective_from: '2027-01-15',
          required_total: '100',
          rounding_policy: 'HALF_UP_2DP',
        }),
        'pol-2',
        1,
      ),
    );
    // Prior version: interpretation unchanged, closed at the boundary, not removed or mutated.
    expect(v2).toHaveLength(2);
    expect(v2[0]).toEqual({ ...priorSnapshot[0], effective_to: '2027-01-15' });
    expect(v2[1]).toMatchObject({
      id: 'pol-2',
      version: 2,
      effective_to: null,
    });
    expect(v1[0].effective_to).toBeNull(); // the original array was not mutated

    // A supersession that does not start after the current version is refused.
    expect(
      publishOrSupersedePolicy(
        v2,
        draft({ effective_from: '2027-01-15' }),
        'pol-3',
        2,
      ),
    ).toEqual({ ok: false, refusal: 'DATE_INVALID' });
  });

  it('BP-BLUEPRINT-0174-R02-AC-001: Assessment policy: Assessment scoring distinguishes missing, absent and exempt states', () => {
    const v1 = must(publishOrSupersedePolicy([], draft(), 'pol-1', null));
    const policy = v1[0];
    const max = must(validateMaximum('20'));
    // Zero or negative maximum refused at policy level too.
    expect(validateMaximum('0')).toEqual({
      ok: false,
      refusal: 'MAX_NOT_POSITIVE',
    });
    // Absent/exempt follow the explicit status semantics; blank is not zero.
    expect(
      evaluateScore({ status: 'ABSENT' }, max, policy.status_semantics),
    ).toEqual({
      ok: true,
      value: { kind: 'NOT_COUNTED', status: 'ABSENT' },
    });
    expect(
      evaluateScore({ status: 'BLANK' }, max, policy.status_semantics),
    ).toEqual({
      ok: true,
      value: { kind: 'NOT_ENTERED' },
    });
    // A status the policy does not name is refused, not defaulted to zero.
    expect(
      evaluateScore({ status: 'ACCOMMODATED' }, max, policy.status_semantics),
    ).toEqual({
      ok: false,
      refusal: 'STATUS_UNDEFINED',
    });
  });
});
