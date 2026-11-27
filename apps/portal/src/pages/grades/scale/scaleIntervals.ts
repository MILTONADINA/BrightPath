/**
 * FR-003 / FR-004 / US-90.2 (BP-BLUEPRINT-0580-001): live gap/overlap checker for
 * the grading scale editor. It mirrors the interval semantics of the backend
 * `grading-scale-intervals.helper.ts` (declared unit, explicit endpoint
 * inclusivity, the representable input grid at `resolution_places`, and the
 * declared `before_banding` half-up rounding) so a registrar sees the first
 * failing input before submitting. The backend activation refusal (422
 * GRADING.SCALE.GAP / OVERLAP) stays authoritative; this module only previews.
 *
 * Exact decimal arithmetic: every value is held as a BigInt count of 1e-4 units
 * (the DTO allows at most four decimal places), so no float rounding can move an
 * endpoint. No default scale exists here: an empty band list is "not configured".
 */

export interface ScaleBandDraft {
  label: string;
  lower: string;
  upper: string;
  lower_inclusive: boolean;
  upper_inclusive: boolean;
  points: string;
}

export interface ScaleRoundingDraft {
  stage: 'before_banding';
  places: number;
  mode: 'half_up';
}

export interface ScaleDraft {
  input_unit: string;
  resolution_places: number;
  domain_min: string;
  domain_max: string;
  rounding: ScaleRoundingDraft | null;
  bands: ScaleBandDraft[];
}

/** Same grid cap as the backend MAX_SCALE_GRID_POINTS. */
export const MAX_SCALE_GRID_POINTS = 200_000;

export const DECIMAL_PATTERN = /^-?(0|[1-9][0-9]*)(\.[0-9]{1,4})?$/;

const UNIT_PLACES = 4;
const ONE = 10_000n;

export function parseDecimal(text: string): bigint | null {
  const trimmed = text.trim();
  if (!DECIMAL_PATTERN.test(trimmed)) return null;
  const negative = trimmed.startsWith('-');
  const [whole, frac = ''] = trimmed.replace('-', '').split('.');
  const units = BigInt(whole) * ONE + BigInt(frac.padEnd(UNIT_PLACES, '0'));
  return negative ? -units : units;
}

export function formatDecimal(units: bigint): string {
  const negative = units < 0n;
  const abs = negative ? -units : units;
  const whole = abs / ONE;
  const frac = (abs % ONE).toString().padStart(UNIT_PLACES, '0').replace(/0+$/, '');
  return `${negative && abs !== 0n ? '-' : ''}${whole}${frac ? `.${frac}` : ''}`;
}

/** Declared pre-banding rounding (ROUND_HALF_UP: ties away from zero), or none. */
export function roundForBanding(rounding: ScaleRoundingDraft | null, value: bigint): bigint {
  if (!rounding) return value;
  const quantum = 10n ** BigInt(UNIT_PLACES - rounding.places);
  if (quantum === 1n) return value;
  const half = quantum / 2n;
  const abs = value < 0n ? -value : value;
  const rounded = ((abs + half) / quantum) * quantum;
  return value < 0n ? -rounded : rounded;
}

interface ParsedBand {
  label: string;
  lower: bigint;
  upper: bigint;
  lowerInclusive: boolean;
  upperInclusive: boolean;
}

function contains(band: ParsedBand, value: bigint): boolean {
  const aboveLower = band.lowerInclusive ? value >= band.lower : value > band.lower;
  const belowUpper = band.upperInclusive ? value <= band.upper : value < band.upper;
  return aboveLower && belowUpper;
}

export function bandsCovering(bands: ParsedBand[], value: bigint): string[] {
  return bands.filter((band) => contains(band, value)).map((band) => band.label);
}

export type ScaleProblemKind = 'gap' | 'overlap';

export interface ScaleProblem {
  kind: ScaleProblemKind;
  /** First and last raw grid inputs (before rounding) that fall in this region. */
  firstInput: string;
  lastInput: string;
  labels: string[];
}

export type ScaleCheck =
  | { status: 'not_configured' }
  | { status: 'invalid'; message: string }
  | { status: 'ok'; gridPoints: number }
  | { status: 'failing'; gridPoints: number; firstFailingInput: string; firstKind: ScaleProblemKind; problems: ScaleProblem[] };

interface Parsed {
  min: bigint;
  max: bigint;
  step: bigint;
  count: number;
  bands: ParsedBand[];
}

function parseDraft(draft: ScaleDraft): Parsed | string {
  if (!draft.input_unit.trim()) return 'Declare the input unit before checking the scale';
  const res = draft.resolution_places;
  if (!Number.isInteger(res) || res < 0 || res > 4) return 'Input decimal places must be a whole number from 0 to 4';
  if (draft.rounding && (!Number.isInteger(draft.rounding.places) || draft.rounding.places < 0 || draft.rounding.places > 4)) {
    return 'Rounding places must be a whole number from 0 to 4';
  }
  const min = parseDecimal(draft.domain_min);
  const max = parseDecimal(draft.domain_max);
  if (min === null || max === null) return 'Input range ends must be exact decimals with at most 4 places';
  if (min > max) return 'The lowest input is above the highest input';
  const bands: ParsedBand[] = [];
  for (const [index, band] of draft.bands.entries()) {
    const name = band.label.trim() || `row ${index + 1}`;
    const lower = parseDecimal(band.lower);
    const upper = parseDecimal(band.upper);
    if (!band.label.trim()) return `Band ${index + 1} needs a label`;
    if (lower === null || upper === null) return `Band "${name}" endpoints must be exact decimals with at most 4 places`;
    if (parseDecimal(band.points) === null) return `Band "${name}" points must be an exact decimal`;
    if (lower > upper) return `Band "${name}" has its lower endpoint above its upper endpoint`;
    bands.push({ label: band.label, lower, upper, lowerInclusive: band.lower_inclusive, upperInclusive: band.upper_inclusive });
  }
  const step = 10n ** BigInt(UNIT_PLACES - res);
  // Mirrors the backend loop `for (i = 0; i < (max - min) / step + 1; i++)`.
  const span = max - min;
  const count = Number(span / step) + (span % step === 0n ? 1 : 2);
  if (count > MAX_SCALE_GRID_POINTS) return 'The input grid is too large to verify; narrow the range or use fewer decimal places';
  return { min, max, step, count, bands };
}

/** Smallest grid index k in [0, count) with pred(rounded(x_k)) true; pred must be monotone. */
function firstIndex(parsed: Parsed, rounding: ScaleRoundingDraft | null, pred: (y: bigint) => boolean): number {
  let lo = 0;
  let hi = parsed.count;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (pred(roundForBanding(rounding, parsed.min + parsed.step * BigInt(mid)))) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/**
 * Coverage is constant between consecutive band endpoints, and rounding is
 * monotone, so checking each endpoint and each open region between endpoints
 * (with binary search for the first and last grid input that lands there) is
 * exactly equivalent to the backend's full grid enumeration.
 */
export function checkScale(draft: ScaleDraft): ScaleCheck {
  if (draft.bands.length === 0) return { status: 'not_configured' };
  const parsed = parseDraft(draft);
  if (typeof parsed === 'string') return { status: 'invalid', message: parsed };
  const { rounding } = draft;
  const points = [...new Set(parsed.bands.flatMap((b) => [b.lower, b.upper]))].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  type Region = { lowExclusive: bigint | null; highExclusive: bigint | null; at: bigint | null };
  const regions: Region[] = [{ lowExclusive: null, highExclusive: points[0], at: null }];
  points.forEach((point, i) => {
    regions.push({ lowExclusive: null, highExclusive: null, at: point });
    regions.push({ lowExclusive: point, highExclusive: points[i + 1] ?? null, at: null });
  });
  const problems: (ScaleProblem & { firstK: number })[] = [];
  for (const region of regions) {
    const enter = (y: bigint) => (region.at !== null ? y >= region.at : region.lowExclusive === null || y > region.lowExclusive);
    const leave = (y: bigint) => (region.at !== null ? y > region.at : region.highExclusive !== null && y >= region.highExclusive);
    const first = firstIndex(parsed, rounding, enter);
    const end = firstIndex(parsed, rounding, leave);
    if (first >= end) continue;
    const sample = roundForBanding(rounding, parsed.min + parsed.step * BigInt(first));
    const labels = bandsCovering(parsed.bands, sample);
    if (labels.length === 1) continue;
    problems.push({
      kind: labels.length === 0 ? 'gap' : 'overlap',
      firstInput: formatDecimal(parsed.min + parsed.step * BigInt(first)),
      lastInput: formatDecimal(parsed.min + parsed.step * BigInt(end - 1)),
      labels,
      firstK: first,
    });
  }
  if (problems.length === 0) return { status: 'ok', gridPoints: parsed.count };
  problems.sort((a, b) => a.firstK - b.firstK);
  return {
    status: 'failing',
    gridPoints: parsed.count,
    firstFailingInput: problems[0].firstInput,
    firstKind: problems[0].kind,
    problems: problems.map(({ firstK: _firstK, ...rest }) => rest),
  };
}

export interface EndpointProbe {
  endpoint: string;
  position: 'below' | 'on' | 'above';
  input: string;
  rounded: string;
  labels: string[];
}

/**
 * FR-004: every endpoint probed immediately below, on and above at the input
 * grid step (integer grid when resolution is 0, fractional otherwise). Probes
 * outside the declared input range are skipped because they are not inputs.
 */
export function endpointProbes(draft: ScaleDraft): EndpointProbe[] {
  const parsed = parseDraft(draft);
  if (typeof parsed === 'string' || draft.bands.length === 0) return [];
  const endpoints = [...new Set(parsed.bands.flatMap((b) => [b.lower, b.upper]))].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const probes: EndpointProbe[] = [];
  for (const endpoint of endpoints) {
    const offsets: [EndpointProbe['position'], bigint][] = [['below', -parsed.step], ['on', 0n], ['above', parsed.step]];
    for (const [position, offset] of offsets) {
      const input = endpoint + offset;
      if (input < parsed.min || input > parsed.max) continue;
      const rounded = roundForBanding(draft.rounding, input);
      probes.push({ endpoint: formatDecimal(endpoint), position, input: formatDecimal(input), rounded: formatDecimal(rounded), labels: bandsCovering(parsed.bands, rounded) });
    }
  }
  return probes;
}

/** Highest declared grade points in a scale (for "Out of" labels); null when none. */
export function scaleMaximumPoints(bands: Pick<ScaleBandDraft, 'points'>[] | null | undefined): string | null {
  let best: bigint | null = null;
  for (const band of bands ?? []) {
    const value = parseDecimal(String(band.points));
    if (value !== null && (best === null || value > best)) best = value;
  }
  return best === null ? null : formatDecimal(best);
}
