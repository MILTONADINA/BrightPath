import { Prisma } from '@prisma/client';

/**
 * FR-003 / FR-004 / US-90.2 (BP-BLUEPRINT-0580-001): a grading scale version
 * is a complete, non-overlapping set of intervals over its declared input unit,
 * with explicit inclusive/exclusive endpoints and a declared rounding stage.
 * Activation enumerates every representable input (the declared resolution
 * grid) and refuses a gap (no band) or an overlap (two bands). A pre-rounding
 * step is applied only when the scale declares it; otherwise an input is
 * banded exactly as written and is never rounded implicitly.
 *
 * Pure: no persistence and no tenant data. The scale is supplied by the caller
 * (institution data, never a default).
 */

export type GradingScaleErrorCode =
  | 'GRADING.SCALE.GAP'
  | 'GRADING.SCALE.OVERLAP'
  | 'GRADING.UNIT.UNKNOWN'
  | 'GRADING.SCALE.INVALID';

export class GradingScaleError extends Error {
  constructor(
    readonly code: GradingScaleErrorCode,
    message: string,
    readonly firstFailingInput?: string,
  ) {
    super(`${code}: ${message}`);
  }
}

export interface ScaleBandSpec {
  label: string;
  lower: string;
  upper: string;
  lower_inclusive: boolean;
  upper_inclusive: boolean;
  points: string;
}

export interface ScaleRoundingSpec {
  /** Applied to the raw input before banding; the only pre-banding change allowed. */
  stage: 'before_banding';
  places: number;
  mode: 'half_up';
}

export interface GradingScaleSpec {
  input_unit: string;
  /** Decimal places of the representable input grid (0 = whole integers). */
  resolution_places: number;
  domain_min: string;
  domain_max: string;
  rounding?: ScaleRoundingSpec | null;
  bands: ScaleBandSpec[];
}

/** Hard cap on enumerated inputs so activation cannot be used as a DoS vector. */
export const MAX_SCALE_GRID_POINTS = 200_000;

const D = (value: string | number): Prisma.Decimal => new Prisma.Decimal(value);

function assertUnit(spec: GradingScaleSpec, inputUnit: string): void {
  if (inputUnit !== spec.input_unit) {
    throw new GradingScaleError(
      'GRADING.UNIT.UNKNOWN',
      `input unit "${inputUnit}" is not the scale unit "${spec.input_unit}"`,
    );
  }
}

/** Band that contains a value, or null. Uses the declared endpoint inclusivity. */
function bandsContaining(
  bands: ScaleBandSpec[],
  value: Prisma.Decimal,
): ScaleBandSpec[] {
  return bands.filter((band) => {
    const lower = D(band.lower);
    const upper = D(band.upper);
    const aboveLower = band.lower_inclusive
      ? value.gte(lower)
      : value.gt(lower);
    const belowUpper = band.upper_inclusive
      ? value.lte(upper)
      : value.lt(upper);
    return aboveLower && belowUpper;
  });
}

/** Apply the declared pre-banding rounding (or none). */
export function roundForBanding(
  spec: GradingScaleSpec,
  raw: Prisma.Decimal,
): Prisma.Decimal {
  if (!spec.rounding) return raw;
  return raw.toDecimalPlaces(
    spec.rounding.places,
    Prisma.Decimal.ROUND_HALF_UP,
  );
}

function validateShape(spec: GradingScaleSpec): void {
  if (
    !Number.isInteger(spec.resolution_places) ||
    spec.resolution_places < 0 ||
    spec.resolution_places > 4
  ) {
    throw new GradingScaleError(
      'GRADING.SCALE.INVALID',
      'resolution_places must be an integer 0..4',
    );
  }
  if (spec.bands.length === 0) {
    throw new GradingScaleError(
      'GRADING.SCALE.INVALID',
      'a scale needs at least one band',
    );
  }
  const min = D(spec.domain_min);
  const max = D(spec.domain_max);
  if (min.gt(max)) {
    throw new GradingScaleError(
      'GRADING.SCALE.INVALID',
      'domain_min exceeds domain_max',
    );
  }
  for (const band of spec.bands) {
    if (D(band.lower).gt(D(band.upper))) {
      throw new GradingScaleError(
        'GRADING.SCALE.INVALID',
        `band "${band.label}" has lower above upper`,
      );
    }
  }
}

/**
 * Refuse a scale that has a gap or an overlap for ANY representable input.
 * Enumerates the grid `domain_min..domain_max` at `resolution_places`, applying
 * the declared rounding, and checks each value is covered by exactly one band.
 */
export function assertScaleActivatable(spec: GradingScaleSpec): void {
  validateShape(spec);
  const step = D(1).div(D(10).pow(spec.resolution_places));
  const max = D(spec.domain_max);
  const points = max.minus(D(spec.domain_min)).div(step).toNumber() + 1;
  if (points > MAX_SCALE_GRID_POINTS) {
    throw new GradingScaleError(
      'GRADING.SCALE.INVALID',
      'input grid is too large to verify',
    );
  }
  for (let i = 0; i < points; i++) {
    const raw = D(spec.domain_min).plus(step.mul(i));
    const covering = bandsContaining(spec.bands, roundForBanding(spec, raw));
    if (covering.length === 0) {
      throw new GradingScaleError(
        'GRADING.SCALE.GAP',
        `no band covers input ${raw.toFixed()}`,
        raw.toFixed(),
      );
    }
    if (covering.length > 1) {
      throw new GradingScaleError(
        'GRADING.SCALE.OVERLAP',
        `bands ${covering.map((b) => b.label).join(', ')} overlap at input ${raw.toFixed()}`,
        raw.toFixed(),
      );
    }
  }
}

/**
 * Band for one input. The unit must equal the scale's declared unit; the value
 * is rounded only by the declared stage. Throws if no band covers it.
 */
export function bandForInput(
  spec: GradingScaleSpec,
  input: { value: string; unit: string },
): ScaleBandSpec {
  assertUnit(spec, input.unit);
  const covering = bandsContaining(
    spec.bands,
    roundForBanding(spec, D(input.value)),
  );
  if (covering.length !== 1) {
    throw new GradingScaleError(
      covering.length === 0 ? 'GRADING.SCALE.GAP' : 'GRADING.SCALE.OVERLAP',
      `input ${input.value} maps to ${covering.length} bands`,
      input.value,
    );
  }
  return covering[0];
}
