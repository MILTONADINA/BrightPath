/** One entry per line; blank lines are dropped. */
export const lines = (value: string | undefined): string[] =>
  (value ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

/** Local date-time input to ISO 8601; blank stays blank. */
export const toIso = (value: string | undefined): string | null =>
  value ? new Date(value).toISOString() : null;
