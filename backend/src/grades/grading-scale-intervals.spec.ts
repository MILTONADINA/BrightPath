import {
  assertScaleActivatable,
  bandForInput,
  GradingScaleError,
  type GradingScaleSpec,
} from './grading-scale-intervals.helper';

/** Returns the GradingScaleError thrown by fn; fails if nothing or another error is thrown. */
const errorOf = (fn: () => unknown): GradingScaleError => {
  try {
    fn();
  } catch (error) {
    if (error instanceof GradingScaleError) return error;
    throw error;
  }
  throw new Error('expected a GradingScaleError');
};

/**
 * FR-003 (BP-BLUEPRINT-0580-001): activation refuses a grading scale with a gap
 * or overlap for any representable input. Fixtures below are test data, not
 * institution defaults.
 */
describe('FR-003 grading scale activation refuses gaps and overlaps', () => {
  const wholeIntegerComplete: GradingScaleSpec = {
    input_unit: 'percent',
    resolution_places: 0,
    domain_min: '0',
    domain_max: '100',
    bands: [
      {
        label: 'F',
        lower: '0',
        upper: '59',
        lower_inclusive: true,
        upper_inclusive: true,
        points: '0',
      },
      {
        label: 'D',
        lower: '60',
        upper: '69',
        lower_inclusive: true,
        upper_inclusive: true,
        points: '1',
      },
      {
        label: 'C',
        lower: '70',
        upper: '79',
        lower_inclusive: true,
        upper_inclusive: true,
        points: '2',
      },
      {
        label: 'B',
        lower: '80',
        upper: '89',
        lower_inclusive: true,
        upper_inclusive: true,
        points: '3',
      },
      {
        label: 'A',
        lower: '90',
        upper: '100',
        lower_inclusive: true,
        upper_inclusive: true,
        points: '4',
      },
    ],
  };

  it('FR-003 activates a complete non-overlapping scale', () => {
    expect(() => assertScaleActivatable(wholeIntegerComplete)).not.toThrow();
  });

  it('FR-003 refuses a gap and names the first failing input', () => {
    const gapped: GradingScaleSpec = {
      ...wholeIntegerComplete,
      bands: [
        {
          label: 'F',
          lower: '0',
          upper: '59',
          lower_inclusive: true,
          upper_inclusive: true,
          points: '0',
        },
        {
          label: 'A',
          lower: '61',
          upper: '100',
          lower_inclusive: true,
          upper_inclusive: true,
          points: '4',
        },
      ],
    };
    const error = errorOf(() => assertScaleActivatable(gapped));
    expect(error.code).toBe('GRADING.SCALE.GAP');
    expect(error.firstFailingInput).toBe('60');
  });

  it('FR-003 refuses an overlap when two inclusive bands share an endpoint', () => {
    const overlapping: GradingScaleSpec = {
      ...wholeIntegerComplete,
      bands: [
        {
          label: 'F',
          lower: '0',
          upper: '60',
          lower_inclusive: true,
          upper_inclusive: true,
          points: '0',
        },
        {
          label: 'D',
          lower: '60',
          upper: '100',
          lower_inclusive: true,
          upper_inclusive: true,
          points: '1',
        },
      ],
    };
    expect(errorOf(() => assertScaleActivatable(overlapping)).code).toBe(
      'GRADING.SCALE.OVERLAP',
    );
  });

  it('FR-003 refuses a band whose lower bound is above its upper bound', () => {
    const inverted: GradingScaleSpec = {
      ...wholeIntegerComplete,
      bands: [
        {
          label: 'X',
          lower: '50',
          upper: '40',
          lower_inclusive: true,
          upper_inclusive: true,
          points: '0',
        },
      ],
    };
    expect(errorOf(() => assertScaleActivatable(inverted)).code).toBe(
      'GRADING.SCALE.INVALID',
    );
  });

  it('FR-003 refuses a grid too large to verify instead of sampling it', () => {
    const tooFine: GradingScaleSpec = {
      ...wholeIntegerComplete,
      resolution_places: 4,
    };
    expect(errorOf(() => assertScaleActivatable(tooFine)).code).toBe(
      'GRADING.SCALE.INVALID',
    );
  });

  it('FR-003 refuses an input whose unit differs from the scale unit', () => {
    expect(
      errorOf(() =>
        bandForInput(wholeIntegerComplete, { value: '75', unit: 'points' }),
      ).code,
    ).toBe('GRADING.UNIT.UNKNOWN');
  });
});
