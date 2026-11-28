/** Reads a string field or null. */
export function field(record: Record<string, unknown>, key: string): string | null {
  const v = record[key];
  return typeof v === 'string' && v.length > 0 ? v : null;
}

export function humanize(value: string | null): string {
  return value ? value.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) : '';
}
