/**
 * FR-003 (BP-BLUEPRINT-0580-001): a scale version must be complete and
 * non-overlapping over its declared unit with explicit endpoint inclusivity;
 * the live checker reports the same first failing input as the backend's full
 * grid enumeration (grading-scale-intervals.helper.ts assertScaleActivatable).
 */
import { describe, it, expect } from 'vitest';
import {
  bandsCovering,
  checkScale,
  formatDecimal,
  parseDecimal,
  roundForBanding,
  type ScaleDraft,
} from './scaleIntervals';
import { halfOpenDraft, wholeIntegerDraft } from './feature90TestUtils';

/** Reference: the backend loop, enumerating every representable input. */
function bruteForceFirstFailure(draft: ScaleDraft): { input: string; kind: 'gap' | 'overlap' } | null {
  const min = parseDecimal(draft.domain_min)!;
  const max = parseDecimal(draft.domain_max)!;
  const step = 10n ** BigInt(4 - draft.resolution_places);
  const bands = draft.bands.map((b) => ({
    label: b.label, lower: parseDecimal(b.lower)!, upper: parseDecimal(b.upper)!,
    lowerInclusive: b.lower_inclusive, upperInclusive: b.upper_inclusive,
  }));
  const points = Number(max - min) / Number(step) + 1;
  for (let i = 0; i < points; i++) {
    const raw = min + step * BigInt(i);
    const covering = bandsCovering(bands, roundForBanding(draft.rounding, raw));
    if (covering.length !== 1) return { input: formatDecimal(raw), kind: covering.length === 0 ? 'gap' : 'overlap' };
  }
  return null;
}

function lcg(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

describe('FR-003 grading scale intervals', () => {
  it('reports not_configured for a scale with no bands', () => {
    expect(checkScale({ ...wholeIntegerDraft(), bands: [] })).toEqual({ status: 'not_configured' });
  });

  it('accepts a complete whole-integer scale on an integer grid', () => {
    expect(checkScale(wholeIntegerDraft())).toEqual({ status: 'ok', gridPoints: 101 });
  });

  it('accepts complete half-open bands on a fractional grid', () => {
    expect(checkScale(halfOpenDraft({ resolution_places: 2 }))).toEqual({ status: 'ok', gridPoints: 10001 });
  });

  it('refuses a gap and names the first failing input', () => {
    const draft = halfOpenDraft();
    draft.bands[1] = { ...draft.bands[1], lower_inclusive: false };
    const result = checkScale(draft);
    expect(result.status).toBe('failing');
    if (result.status !== 'failing') return;
    expect(result.firstKind).toBe('gap');
    expect(result.firstFailingInput).toBe('50');
    expect(result.problems).toEqual([{ kind: 'gap', firstInput: '50', lastInput: '50', labels: [] }]);
  });

  it('refuses an overlap where two bands include the same endpoint', () => {
    const draft = halfOpenDraft();
    draft.bands[0] = { ...draft.bands[0], upper_inclusive: true };
    const result = checkScale(draft);
    expect(result.status === 'failing' && result.firstKind).toBe('overlap');
    expect(result.status === 'failing' && result.problems[0].labels).toEqual(['F', 'P']);
  });

  it('refuses inputs below the lowest band and above the highest band', () => {
    const result = checkScale(halfOpenDraft({ domain_min: '-1', domain_max: '101', resolution_places: 0 }));
    expect(result.status === 'failing' && result.problems.map((p) => [p.firstInput, p.lastInput])).toEqual([['-1', '-1'], ['101', '101']]);
  });

  it('refuses malformed endpoints, inverted bands and an undeclared unit as invalid', () => {
    expect(checkScale(wholeIntegerDraft({ input_unit: ' ' })).status).toBe('invalid');
    const inverted = wholeIntegerDraft();
    inverted.bands[0] = { ...inverted.bands[0], lower: '60' };
    expect(checkScale(inverted)).toMatchObject({ status: 'invalid' });
    const malformed = wholeIntegerDraft();
    malformed.bands[0] = { ...malformed.bands[0], upper: '49.12345' };
    expect(checkScale(malformed)).toMatchObject({ status: 'invalid' });
  });

  it('refuses a grid larger than the backend verification cap', () => {
    expect(checkScale(halfOpenDraft({ resolution_places: 4 }))).toMatchObject({ status: 'invalid' });
  });

  it('agrees with full grid enumeration on random scales', () => {
    const rand = lcg(90);
    for (let round = 0; round < 200; round++) {
      const cuts = [0, ...Array.from({ length: 3 }, () => Math.floor(rand() * 100)).sort((a, b) => a - b), 100];
      const bands = cuts.slice(0, -1).map((lower, i) => ({
        label: `B${i}`,
        lower: String(lower + (rand() < 0.2 && lower + 1 <= cuts[i + 1] ? 1 : 0)),
        upper: String(cuts[i + 1]),
        lower_inclusive: rand() < 0.7,
        upper_inclusive: rand() < 0.5,
        points: String(i),
      }));
      const places = Math.floor(rand() * 3);
      const draft: ScaleDraft = {
        input_unit: 'percent',
        resolution_places: places,
        domain_min: '0',
        domain_max: '100',
        rounding: rand() < 0.4 ? { stage: 'before_banding', places: Math.floor(rand() * 2), mode: 'half_up' } : null,
        bands,
      };
      const expected = bruteForceFirstFailure(draft);
      const actual = checkScale(draft);
      if (expected === null) expect(actual.status).toBe('ok');
      else expect(actual).toMatchObject({ status: 'failing', firstFailingInput: expected.input, firstKind: expected.kind });
    }
  });
});
