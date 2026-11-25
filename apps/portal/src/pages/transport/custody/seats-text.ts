/**
 * US-38.3 (BP-TRANSPORT-ASSIGN-001): the seat count the assign dialog may show.
 * Split out of `AssignLearnerDialog.tsx` so that file exports components only
 * (react-refresh/only-export-components).
 */

/** Seats shown never exceed the vehicle capacity, whatever the count says. */
export function seatsText(assigned: number | undefined, capacity: number | undefined): string | null {
  if (typeof capacity !== 'number' || !Number.isFinite(capacity) || capacity < 0) return null;
  const shown = Math.min(Math.max(0, assigned ?? 0), capacity);
  return `${shown} of ${capacity} seats assigned`;
}
