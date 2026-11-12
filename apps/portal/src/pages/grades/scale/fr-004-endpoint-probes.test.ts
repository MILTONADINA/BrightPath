/**
 * FR-004 (BP-BLUEPRINT-0580-001): every endpoint is probed immediately below,
 * on and above for integer and fractional inputs; whole-integer bands are not
 * reused for fractional inputs without declared rounding, and no pre-rounding
 * change is applied implicitly.
 */
import { describe, it, expect } from 'vitest';
import { checkScale, endpointProbes, parseDecimal, roundForBanding, formatDecimal } from './scaleIntervals';
import { wholeIntegerDraft } from './feature90TestUtils';

const HALF_UP_0 = { stage: 'before_banding' as const, places: 0, mode: 'half_up' as const };

describe('FR-004 endpoint probes and rounding stage', () => {
  it('probes below, on and above every endpoint on the integer grid', () => {
    const probes = endpointProbes(wholeIntegerDraft());
    const at69 = probes.filter((p) => p.endpoint === '69').map((p) => [p.position, p.input, p.labels]);
    expect(at69).toEqual([['below', '68', ['P']], ['on', '69', ['P']], ['above', '70', ['D']]]);
    // Probes outside the declared input range are not inputs and are skipped.
    expect(probes.find((p) => p.endpoint === '0' && p.position === 'below')).toBeUndefined();
    expect(probes.find((p) => p.endpoint === '100' && p.position === 'above')).toBeUndefined();
    expect(probes.every((p) => p.labels.length === 1)).toBe(true);
  });

  it('probes fractional neighbours and exposes the gap on whole-integer bands', () => {
    const probes = endpointProbes(wholeIntegerDraft({ resolution_places: 1 }));
    const above69 = probes.find((p) => p.endpoint === '69' && p.position === 'above');
    expect(above69).toMatchObject({ input: '69.1', rounded: '69.1', labels: [] });
    expect(checkScale(wholeIntegerDraft({ resolution_places: 1 }))).toMatchObject({ status: 'failing', firstFailingInput: '49.1' });
  });

  it('never rounds implicitly: 69.5 is unmapped until a rounding stage is declared', () => {
    const value = parseDecimal('69.5')!;
    expect(formatDecimal(roundForBanding(null, value))).toBe('69.5');
    const unrounded = checkScale(wholeIntegerDraft({ resolution_places: 1 }));
    expect(unrounded.status === 'failing' && unrounded.problems.some((p) => p.firstInput === '69.1' && p.lastInput === '69.9')).toBe(true);
    const rounded = wholeIntegerDraft({ resolution_places: 1, rounding: HALF_UP_0 });
    expect(checkScale(rounded)).toEqual({ status: 'ok', gridPoints: 1001 });
    const probe = endpointProbes(rounded).find((p) => p.endpoint === '69' && p.position === 'above');
    expect(probe).toMatchObject({ input: '69.1', rounded: '69', labels: ['P'] });
  });

  it('rounds half up with ties away from zero, like Prisma.Decimal ROUND_HALF_UP', () => {
    const round = (text: string, places: number) =>
      formatDecimal(roundForBanding({ stage: 'before_banding', places, mode: 'half_up' }, parseDecimal(text)!));
    expect(round('69.5', 0)).toBe('70');
    expect(round('69.49', 0)).toBe('69');
    expect(round('-0.5', 0)).toBe('-1');
    expect(round('49.95', 1)).toBe('50');
    expect(round('49.9449', 2)).toBe('49.94');
    expect(round('12.3456', 4)).toBe('12.3456');
  });
});
