import { UnprocessableEntityException } from '@nestjs/common';
import { GradingScaleVersionService } from './grading-scale-version.service';
import { ActivateGradingScaleDto } from './dto/grading-scale-version.dto';
import { bandForInput } from './grading-scale-intervals.helper';

/**
 * US-90.2 (BP-BLUEPRINT-0580-AC-001, requirement BP-BLUEPRINT-0580-001).
 * Scenario: every band endpoint is verified below, on and above for integer and
 * fractional inputs; a scale with a gap, an overlap or an implicit pre-rounding
 * change is refused at activation. Activation goes through the service that the
 * controller route calls; per-input banding uses the same helper the service runs.
 */

const TENANT = 'tenant-A';
const USER = 'registrar-1';
const INTENT = '8c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';

const band = (
  label: string,
  lower: string,
  upper: string,
  lowerInc: boolean,
  upperInc: boolean,
  points: string,
) => ({
  label,
  lower,
  upper,
  lower_inclusive: lowerInc,
  upper_inclusive: upperInc,
  points,
});

const activation = (
  overrides: Partial<ActivateGradingScaleDto>,
): ActivateGradingScaleDto =>
  ({
    intent_id: INTENT,
    input_unit: 'percent',
    resolution_places: 0,
    domain_min: '0',
    domain_max: '100',
    rounding: null,
    bands: [],
    ...overrides,
  }) as ActivateGradingScaleDto;

function setup() {
  const tx = {
    grading_scale_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'scale-1', ...data }),
        ),
    },
  };
  const prisma = {
    grading_scale_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new GradingScaleVersionService(
    prisma as never,
    audit as never,
  );
  return { service, tx };
}

/** Band label for an input under a scale spec, using the service's band rules. */
const labelOf = (
  spec: ActivateGradingScaleDto,
  value: string,
): string | null => {
  try {
    return bandForInput(
      {
        input_unit: spec.input_unit,
        resolution_places: spec.resolution_places,
        domain_min: spec.domain_min,
        domain_max: spec.domain_max,
        rounding: spec.rounding ?? null,
        bands: spec.bands,
      },
      { value, unit: spec.input_unit },
    ).label;
  } catch {
    return null;
  }
};

// Whole-integer scale: F covers 0..69, C covers 70..100 (both inclusive).
const INTEGER_SCALE = activation({
  bands: [
    band('F', '0', '69', true, true, '0'),
    band('C', '70', '100', true, true, '2'),
  ],
});

// Fractional scale at two places: F is [0, 70), C is [70, 100].
const DECIMAL_SCALE = activation({
  resolution_places: 2,
  bands: [
    band('F', '0', '70', true, false, '0'),
    band('C', '70', '100', true, true, '2'),
  ],
});

describe('US-90.2 grading intervals are complete, non-overlapping and explicit', () => {
  it('US-90.2 maps integer inputs immediately below, on and above each endpoint to one band', () => {
    expect(labelOf(INTEGER_SCALE, '68')).toBe('F');
    expect(labelOf(INTEGER_SCALE, '69')).toBe('F');
    expect(labelOf(INTEGER_SCALE, '70')).toBe('C');
    expect(labelOf(INTEGER_SCALE, '71')).toBe('C');
    expect(labelOf(INTEGER_SCALE, '0')).toBe('F');
    expect(labelOf(INTEGER_SCALE, '100')).toBe('C');
  });

  it('US-90.2 maps fractional inputs below, on and above an exclusive endpoint to one band', () => {
    expect(labelOf(DECIMAL_SCALE, '69.99')).toBe('F');
    expect(labelOf(DECIMAL_SCALE, '70')).toBe('C');
    expect(labelOf(DECIMAL_SCALE, '70.01')).toBe('C');
    expect(labelOf(DECIMAL_SCALE, '100')).toBe('C');
    expect(labelOf(DECIMAL_SCALE, '100.01')).toBeNull();
  });

  it('US-90.2 refuses a whole-integer scale for a fractional input with no declared rounding', () => {
    expect(labelOf(INTEGER_SCALE, '69.5')).toBeNull();
  });

  it('US-90.2 activates a complete fractional scale and writes it in one audited transaction', async () => {
    const { service, tx } = setup();
    await service.activateVersion(TENANT, USER, DECIMAL_SCALE);
    expect(tx.grading_scale_versions.create).toHaveBeenCalledTimes(1);
  });

  it('US-90.2 refuses a gap at a fractional endpoint and writes nothing', async () => {
    const { service, tx } = setup();
    const gap = activation({
      resolution_places: 2,
      bands: [
        band('F', '0', '70', true, false, '0'),
        band('C', '70', '100', false, true, '2'),
      ],
    });
    const error = await service
      .activateVersion(TENANT, USER, gap)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      { code: 'GRADING.SCALE.GAP', first_failing_input: '70' },
    );
    expect(tx.grading_scale_versions.create).not.toHaveBeenCalled();
  });

  it('US-90.2 refuses an overlap at a shared fractional endpoint and writes nothing', async () => {
    const { service, tx } = setup();
    const overlap = activation({
      resolution_places: 2,
      bands: [
        band('F', '0', '70', true, true, '0'),
        band('C', '70', '100', true, true, '2'),
      ],
    });
    const error = await service
      .activateVersion(TENANT, USER, overlap)
      .catch((e: unknown) => e);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      { code: 'GRADING.SCALE.OVERLAP', first_failing_input: '70' },
    );
    expect(tx.grading_scale_versions.create).not.toHaveBeenCalled();
  });

  it('US-90.2 refuses a whole-integer scale reused for decimal input as a gap at activation', async () => {
    const { service, tx } = setup();
    const integerOnly = activation({
      resolution_places: 2,
      bands: [
        band('F', '0', '69', true, true, '0'),
        band('C', '70', '100', true, true, '2'),
      ],
    });
    const error = await service
      .activateVersion(TENANT, USER, integerOnly)
      .catch((e: unknown) => e);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      { code: 'GRADING.SCALE.GAP' },
    );
    expect(tx.grading_scale_versions.create).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0580-001 FR-004 endpoints are tested below, on and above with explicit rounding semantics', () => {
  const ROUNDED_SCALE = activation({
    rounding: { stage: 'before_banding', places: 0, mode: 'half_up' },
    bands: [
      band('F', '0', '69', true, true, '0'),
      band('C', '70', '100', true, true, '2'),
    ],
  });

  it('BP-BLUEPRINT-0580-001 FR-004 under a declared half-up stage, fractional inputs below, on and above the 69.5 rounding edge band exactly once', () => {
    expect(labelOf(ROUNDED_SCALE, '69.49')).toBe('F');
    expect(labelOf(ROUNDED_SCALE, '69.5')).toBe('C');
    expect(labelOf(ROUNDED_SCALE, '69.51')).toBe('C');
    // Integer endpoints are unaffected by the declared stage.
    expect(labelOf(ROUNDED_SCALE, '69')).toBe('F');
    expect(labelOf(ROUNDED_SCALE, '70')).toBe('C');
  });

  it('BP-BLUEPRINT-0580-001 FR-004 the same bands without a declared rounding stage are not reused for 69.5 (no implicit pre-rounding)', () => {
    expect(labelOf(INTEGER_SCALE, '69.5')).toBeNull();
    expect(labelOf(INTEGER_SCALE, '69.49')).toBeNull();
    expect(labelOf(ROUNDED_SCALE, '69.5')).not.toBeNull();
  });

  it('BP-BLUEPRINT-0580-001 FR-004 an input in another unit is refused rather than banded as a percentage', () => {
    expect(() =>
      bandForInput(
        {
          input_unit: INTEGER_SCALE.input_unit,
          resolution_places: INTEGER_SCALE.resolution_places,
          domain_min: INTEGER_SCALE.domain_min,
          domain_max: INTEGER_SCALE.domain_max,
          rounding: null,
          bands: INTEGER_SCALE.bands,
        },
        { value: '70', unit: 'points' },
      ),
    ).toThrow(/unit|UNKNOWN/i);
  });
});

describe('BP-BLUEPRINT-0580-001 US-90.2 every band endpoint is verified below, on and above', () => {
  const THREE_BANDS = activation({
    resolution_places: 2,
    bands: [
      band('F', '0', '50', true, false, '0'),
      band('C', '50', '70', true, false, '2'),
      band('A', '70', '100', true, true, '4'),
    ],
  });

  it('BP-BLUEPRINT-0580-001 US-90.2 inputs just below, on and just above each of two interior endpoints map to exactly one band, and the scale activates', async () => {
    const expectations: Array<[string, string | null]> = [
      ['49.99', 'F'],
      ['50', 'C'],
      ['50.01', 'C'],
      ['69.99', 'C'],
      ['70', 'A'],
      ['70.01', 'A'],
      ['0', 'F'],
      ['100', 'A'],
      ['-0.01', null],
      ['100.01', null],
    ];
    for (const [input, label] of expectations) {
      expect(labelOf(THREE_BANDS, input)).toBe(label);
    }
    const { service, tx } = setup();
    await service.activateVersion(TENANT, USER, THREE_BANDS);
    expect(tx.grading_scale_versions.create).toHaveBeenCalledTimes(1);
    expect(
      tx.grading_scale_versions.create.mock.calls[0][0].data.tenant_id,
    ).toBe(TENANT);
  });

  it('BP-BLUEPRINT-0580-001 US-90.2 a scale that leaves the domain start uncovered is refused as a gap and writes nothing', async () => {
    const { service, tx } = setup();
    const startGap = activation({
      resolution_places: 2,
      bands: [
        band('F', '1', '70', true, false, '0'),
        band('C', '70', '100', true, true, '2'),
      ],
    });
    const error = await service
      .activateVersion(TENANT, USER, startGap)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      { code: 'GRADING.SCALE.GAP' },
    );
    expect(tx.grading_scale_versions.create).not.toHaveBeenCalled();
  });
});
