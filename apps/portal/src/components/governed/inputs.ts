/** One entry per line; blank lines are dropped. */
export const lines = (value: string | undefined): string[] =>
  (value ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
