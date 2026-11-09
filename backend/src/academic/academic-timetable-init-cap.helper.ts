/** Per-input row ceiling for the timetable bootstrap (INV-TRUTH-004). */
export const TIMETABLE_INPUT_CAP = 1000;

/**
 * Keeps at most TIMETABLE_INPUT_CAP rows. The caller must fetch one row more
 * than the cap; `truncated` then says the generator input is partial.
 */
export function capTimetableInput<T>(rows: T[]): {
  rows: T[];
  truncated: boolean;
} {
  return rows.length > TIMETABLE_INPUT_CAP
    ? { rows: rows.slice(0, TIMETABLE_INPUT_CAP), truncated: true }
    : { rows, truncated: false };
}

/** True when any capped input was cut, so the generator input is partial. */
export function anyCapTruncated(...inputs: { truncated: boolean }[]): boolean {
  return inputs.some((input) => input.truncated);
}
