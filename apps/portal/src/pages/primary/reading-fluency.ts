/**
 * INV-TRUTH-002 — a displayed figure MUST be derived from the viewer's data.
 *
 * The "Avg. Fluency" card computed
 *   `sum(fluency_wpm || 0) / filteredStudents.length`
 * over EVERY student in the class, while `fluency_wpm` is `number | null` and
 * null means "not assessed yet" — the same file already renders it as '-' in
 * the table. Unassessed students therefore contributed 0 to the numerator and
 * still counted in the denominator, so a class of 30 where 10 students had been
 * assessed at an average of 90 WPM displayed "30 WPM": a third of the true
 * figure, presented as a measurement.
 *
 * The average is now over the students who actually have a recorded reading
 * assessment, and is `null` — rendered as an em dash, never 0 — when nobody
 * has been assessed.
 */

export interface FluencyAverage {
  /** Mean WPM across assessed students, or null when none are assessed. */
  average: number | null;
  /** How many of the students in view carry a recorded fluency measurement. */
  assessed: number;
  /** How many students are in view at all. */
  total: number;
}

export function averageFluencyWpm(
  students: ReadingFluencyInput[] | null | undefined,
): FluencyAverage {
  const inView = students ?? [];
  const measured = inView
    .map((s) => s.fluency_wpm)
    .filter((wpm): wpm is number => typeof wpm === 'number' && Number.isFinite(wpm));

  if (measured.length === 0) {
    return { average: null, assessed: 0, total: inView.length };
  }
  const sum = measured.reduce((acc, wpm) => acc + wpm, 0);
  return {
    average: Math.round(sum / measured.length),
    assessed: measured.length,
    total: inView.length,
  };
}

export interface ReadingFluencyInput {
  fluency_wpm: number | null;
}

/** Badge variant per reading level (moved out of the page for the 300-line gate). */
export type ReadingLevelVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'outline'
  | 'success'
  | 'warning';

const LEVEL_VARIANTS: Record<string, ReadingLevelVariant> = {
  'Pre-emergent': 'outline',
  Emergent: 'destructive',
  Early: 'warning',
  Transitional: 'warning',
  Fluent: 'success',
  Advanced: 'secondary',
};

export function getLevelColor(level: string): ReadingLevelVariant {
  return LEVEL_VARIANTS[level] || 'outline';
}
