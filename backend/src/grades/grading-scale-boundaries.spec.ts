import {
  assertScaleActivatable,
  bandForInput,
  GradingScaleError,
  type GradingScaleSpec,
} from './grading-scale-intervals.helper';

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
 * FR-004 (BP-BLUEPRINT-0580-001): each endpoint is checked immediately below,
 * on and above, for integer and fractional inputs. Whole-integer bands are not
 * reused for decimal inputs without a declared rounding stage, and no
 * pre-rounding change is applied implicitly.
 */
describe('FR-004 endpoint boundaries and rounding stage', () => {
  // Decimal input at two places: the boundary between C and B is 70.00.
  const decimalScale: GradingScaleSpec = {
    input_unit: 'percent',
    resolution_places: 2,
    domain_min: '0',
    domain_max: '100',
    rounding: null,
    bands: [
      {
        label: 'D',
        lower: '60',
        upper: '70',
        lower_inclusive: true,
        upper_inclusive: false,
        points: '1',
      },
      {
        label: 'C',
        lower: '70',
        upper: '80',
        lower_inclusive: true,
        upper_inclusive: false,
        points: '2',
      },
      {
        label: 'B',
        lower: '80',
        upper: '100',
        lower_inclusive: true,
        upper_inclusive: true,
        points: '3',
      },
      {
        label: 'F',
        lower: '0',
        upper: '60',
        lower_inclusive: true,
        upper_inclusive: false,
        points: '0',
      },
    ],
  };

  const labelFor = (scale: GradingScaleSpec, value: string): string =>
    bandForInput(scale, { value, unit: scale.input_unit }).label;

  it('FR-004 activates the decimal scale: every fractional input is covered once', () => {
    expect(() => assertScaleActivatable(decimalScale)).not.toThrow();
  });

  it('FR-004 maps just below, on and above an exclusive-upper endpoint to the correct band', () => {
    expect(labelFor(decimalScale, '69.99')).toBe('D');
    expect(labelFor(decimalScale, '70')).toBe('C');
    expect(labelFor(decimalScale, '70.01')).toBe('C');
  });

  it('FR-004 maps just below, on and above an inclusive lower endpoint correctly', () => {
    expect(labelFor(decimalScale, '59.99')).toBe('F');
    expect(labelFor(decimalScale, '60')).toBe('D');
    expect(labelFor(decimalScale, '60.01')).toBe('D');
  });

  it('FR-004 includes the inclusive upper endpoint of the top band and refuses past it', () => {
    expect(labelFor(decimalScale, '100')).toBe('B');
    expect(
      errorOf(() =>
        bandForInput(decimalScale, { value: '100.01', unit: 'percent' }),
      ).code,
    ).toBe('GRADING.SCALE.GAP');
  });

  it('FR-004 refuses a whole-integer band reused for a fractional input with no rounding stage', () => {
    // Integer bands 60-69 and 70-79 (both inclusive) leave (69, 70) uncovered.
    const integerOnly: GradingScaleSpec = {
      input_unit: 'percent',
      resolution_places: 0,
      domain_min: '60',
      domain_max: '79',
      rounding: null,
      bands: [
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
      ],
    };
    // The whole-integer scale is complete for the integers it declares...
    expect(() => assertScaleActivatable(integerOnly)).not.toThrow();
    expect(
      errorOf(() =>
        bandForInput(integerOnly, { value: '69.5', unit: 'percent' }),
      ).code,
    ).toBe('GRADING.SCALE.GAP');
  });

  it('FR-004 applies a declared half-up rounding stage exactly once and records the banding', () => {
    const rounded: GradingScaleSpec = {
      input_unit: 'percent',
      resolution_places: 2,
      domain_min: '0',
      domain_max: '100',
      rounding: { stage: 'before_banding', places: 0, mode: 'half_up' },
      bands: [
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
          upper: '100',
          lower_inclusive: true,
          upper_inclusive: true,
          points: '3',
        },
        {
          label: 'F',
          lower: '0',
          upper: '59',
          lower_inclusive: true,
          upper_inclusive: true,
          points: '0',
        },
      ],
    };
    // 69.5 rounds half-up to 70 and maps to C; 69.4 rounds to 69 and maps to D.
    expect(labelFor(rounded, '69.5')).toBe('C');
    expect(labelFor(rounded, '69.4')).toBe('D');
    expect(() => assertScaleActivatable(rounded)).not.toThrow();
  });

  it('FR-004 never rounds implicitly: without a declared stage 69.5 stays fractional', () => {
    // Same bands as the decimal scale, no rounding declared: 69.5 is banded
    // as written (D), never pre-rounded to 70 (C).
    expect(labelFor(decimalScale, '69.5')).toBe('D');
  });
});
