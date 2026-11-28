/** Calendar date as recorded (school-local); no timezone shifting. */
export function formatDay(value: string | null): string {
  return value ?? 'Not set';
}

/** Instant shown in the viewer's locale with its date and time. */
export function formatInstant(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}
