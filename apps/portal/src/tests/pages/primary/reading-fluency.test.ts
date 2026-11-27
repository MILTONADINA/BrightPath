/**
 * INV-TRUTH-002 regression guard for the Reading Program "Avg. Fluency" card.
 *
 * The page divided `sum(fluency_wpm || 0)` by EVERY student in view, while
 * `fluency_wpm` is `number | null` and null means "not assessed" (the same page
 * renders it as '-' in the table). A class of 30 where only 10 students had a
 * recorded assessment averaging 90 WPM therefore displayed "30 WPM" — a third
 * of the truth, shown as a measurement.
 */

import { describe, it, expect } from 'vitest';
import { averageFluencyWpm, getLevelColor } from '@/pages/primary/reading-fluency';

const assessed = (wpm: number) => ({ fluency_wpm: wpm });
const unassessed = () => ({ fluency_wpm: null });

describe('averageFluencyWpm — INV-TRUTH-002', () => {
  it('averages only the students who have been assessed', () => {
    // 10 assessed at 90 WPM, 20 never assessed. The old formula gave 30.
    const students = [
      ...Array.from({ length: 10 }, () => assessed(90)),
      ...Array.from({ length: 20 }, unassessed),
    ];

    expect(averageFluencyWpm(students)).toEqual({
      average: 90,
      assessed: 10,
      total: 30,
    });
  });

  it('reports null — not 0 — when nobody has been assessed', () => {
    expect(averageFluencyWpm([unassessed(), unassessed()])).toEqual({
      average: null,
      assessed: 0,
      total: 2,
    });
  });

  it('reports null for an empty class rather than an invented zero', () => {
    expect(averageFluencyWpm([])).toEqual({ average: null, assessed: 0, total: 0 });
    expect(averageFluencyWpm(undefined)).toEqual({ average: null, assessed: 0, total: 0 });
  });

  it('keeps a genuine measurement of zero words per minute', () => {
    expect(averageFluencyWpm([assessed(0), assessed(10)])).toEqual({
      average: 5,
      assessed: 2,
      total: 2,
    });
  });

  it('ignores a non-finite reading rather than poisoning the mean', () => {
    expect(
      averageFluencyWpm([assessed(60), { fluency_wpm: Number.NaN }]),
    ).toEqual({ average: 60, assessed: 1, total: 2 });
  });

  it('rounds to a whole word per minute', () => {
    expect(averageFluencyWpm([assessed(90), assessed(91)]).average).toBe(91);
  });
});

describe('getLevelColor', () => {
  it('maps each known reading level and falls back to outline', () => {
    expect(getLevelColor('Fluent')).toBe('success');
    expect(getLevelColor('Emergent')).toBe('destructive');
    expect(getLevelColor('Nonsense')).toBe('outline');
  });
});
