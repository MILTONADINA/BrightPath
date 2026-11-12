/**
 * Dates on the Jobs screens are shown in the school timezone when the caller
 * passes it (spec Localisation: school-local dates use the configured IANA
 * zone); otherwise in the browser zone, with the zone name visible either way.
 * Explicit parts are used because `dateStyle`/`timeStyle` cannot be combined
 * with `timeZoneName`.
 */
export function formatJobsDate(iso: string, timeZone?: string | null): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'an unknown date';
  try {
    return new Intl.DateTimeFormat('en', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: timeZone ?? undefined,
      timeZoneName: 'short',
    }).format(date);
  } catch {
    return date.toISOString();
  }
}
