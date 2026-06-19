/**
 * disciplinary_hearings.hearing_time is `@db.Time(6)`. The portal sends a bare
 * "HH:mm" string which Prisma's query engine rejects at runtime (opaque 500 —
 * the global http-exception filter has no Prisma branch). Convert it to a full
 * datetime first, mirroring ClinicVisitsService. Extracted as a free function
 * so the service stays under the backend service line limit.
 */
export function toHearingTime(t?: string | null): Date | undefined {
  if (!t) return undefined;
  const full = /^\d{2}:\d{2}$/.test(t) ? `${t}:00` : t;
  return new Date(`1970-01-01T${full}Z`);
}
