/** Local date-time input to ISO 8601; blank stays blank. */
export const toIso = (value: string | undefined): string | null =>
  value ? new Date(value).toISOString() : null;
