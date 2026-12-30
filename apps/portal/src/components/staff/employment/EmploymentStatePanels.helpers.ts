export const wrapTextSx = { overflowWrap: 'anywhere', wordBreak: 'break-word' } as const;

/** Format a server date or instant without locale assumptions: YYYY-MM-DD. */
export function isoDate(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : '-';
}
