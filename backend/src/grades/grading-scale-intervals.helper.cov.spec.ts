import {
  assertScaleActivatable,
  bandForInput,
  GradingScaleError,
  MAX_SCALE_GRID_POINTS,
  roundForBanding,
  type GradingScaleSpec,
} from './grading-scale-intervals.helper';
import { Prisma } from '@prisma/client';

const band = (
  label: string,
  lower: string,
  upper: string,
  li = true,
  ui = true,
) => ({
  label,
  lower,
  upper,
  lower_inclusive: li,
  upper_inclusive: ui,
  points: '1',
});
const spec = (over: Partial<GradingScaleSpec> = {}): GradingScaleSpec => ({
  input_unit: 'percent',
  resolution_places: 0,
  domain_min: '0',
  domain_max: '10',
  rounding: null,
  bands: [band('LOW', '0', '4'), band('HIGH', '5', '10')],
  ...over,
});
const failure = (fn: () => unknown): GradingScaleError => {
  try {
    fn();
  } catch (e) {
    return e as GradingScaleError;
  }
  throw new Error('expected a GradingScaleError');
};

describe('assertScaleActivatable shape validation', () => {
  it.each([
    [
      'non-integer resolution',
      spec({ resolution_places: 1.5 }),
      'resolution_places',
    ],
    [
      'negative resolution',
      spec({ resolution_places: -1 }),
      'resolution_places',
    ],
    ['resolution above 4', spec({ resolution_places: 5 }), 'resolution_places'],
    ['no bands', spec({ bands: [] }), 'at least one band'],
    [
      'inverted domain',
      spec({ domain_min: '10', domain_max: '0' }),
      'domain_min exceeds domain_max',
    ],
    [
      'inverted band',
      spec({ bands: [band('BAD', '9', '1')] }),
      'band "BAD" has lower above upper',
    ],
  ])('refuses %s as an invalid scale', (_n, s, text) => {
    const err = failure(() => assertScaleActivatable(s));
    expect(err.code).toBe('GRADING.SCALE.INVALID');
    expect(err.message).toContain(text);
  });

  it('refuses a grid too large to enumerate', () => {
    const err = failure(() =>
      assertScaleActivatable(
        spec({
          resolution_places: 4,
          domain_max: String(MAX_SCALE_GRID_POINTS),
        }),
      ),
    );
    expect(err.message).toContain('too large');
  });
});

describe('assertScaleActivatable coverage', () => {
  it('accepts a gap-free, overlap-free scale', () => {
    expect(() =>
      assertScaleActivatable(
        spec({ bands: [band('LOW', '0', '4'), band('HIGH', '5', '10')] }),
      ),
    ).not.toThrow();
  });

  it('names the first uncovered and the first doubly-covered input', () => {
    const gap = failure(() =>
      assertScaleActivatable(
        spec({ bands: [band('LOW', '0', '3'), band('HIGH', '5', '10')] }),
      ),
    );
    expect(gap.code).toBe('GRADING.SCALE.GAP');
    expect(gap.firstFailingInput).toBe('4');
    const overlap = failure(() =>
      assertScaleActivatable(
        spec({ bands: [band('LOW', '0', '5'), band('HIGH', '5', '10')] }),
      ),
    );
    expect(overlap.code).toBe('GRADING.SCALE.OVERLAP');
    expect(overlap.firstFailingInput).toBe('5');
    expect(overlap.message).toContain('LOW, HIGH');
  });

  it('honours exclusive endpoints', () => {
    const s = spec({
      bands: [
        band('LOW', '0', '5', true, false),
        band('HIGH', '5', '10', true, true),
      ],
    });
    expect(() => assertScaleActivatable(s)).not.toThrow();
    const open = spec({
      bands: [
        band('LOW', '-1', '5', false, false),
        band('HIGH', '5', '10', false, true),
      ],
    });
    expect(failure(() => assertScaleActivatable(open)).code).toBe(
      'GRADING.SCALE.GAP',
    );
  });
});

describe('roundForBanding and bandForInput', () => {
  const rounded = spec({
    resolution_places: 1,
    rounding: { stage: 'before_banding', places: 0, mode: 'half_up' },
    domain_max: '10',
    bands: [band('LOW', '0', '4'), band('HIGH', '5', '10')],
  });

  it('rounds half up only when a rounding stage is declared', () => {
    expect(roundForBanding(rounded, new Prisma.Decimal('4.5')).toFixed()).toBe(
      '5',
    );
    expect(roundForBanding(spec(), new Prisma.Decimal('4.5')).toFixed()).toBe(
      '4.5',
    );
  });

  it('bands a rounded input, refuses a foreign unit and reports gap or overlap', () => {
    expect(bandForInput(rounded, { value: '4.5', unit: 'percent' }).label).toBe(
      'HIGH',
    );
    expect(
      failure(() => bandForInput(rounded, { value: '4', unit: 'points' })).code,
    ).toBe('GRADING.UNIT.UNKNOWN');
    const gap = failure(() =>
      bandForInput(spec({ bands: [band('LOW', '0', '3')] }), {
        value: '7',
        unit: 'percent',
      }),
    );
    expect(gap.code).toBe('GRADING.SCALE.GAP');
    expect(gap.firstFailingInput).toBe('7');
    const overlap = failure(() =>
      bandForInput(
        spec({ bands: [band('A', '0', '10'), band('B', '5', '10')] }),
        { value: '6', unit: 'percent' },
      ),
    );
    expect(overlap.code).toBe('GRADING.SCALE.OVERLAP');
  });
});
