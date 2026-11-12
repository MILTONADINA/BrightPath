/**
 * Feature 46 participant helpers. A participant is one registered reservation
 * or one reserved guest of it (FR-010: guests are individual participants).
 * Registration alone never yields check-in or attendance (FR-009): these
 * helpers derive check-in status ONLY from evidence rows the server returned.
 */
import type { AlumniCheckIn, AlumniReservationListItem } from '@/lib/api/alumni-event-operations';

export interface Participant {
  key: string;
  reservationId: string;
  guestId: string | null;
  label: string;
}

export function participantsFrom(items: AlumniReservationListItem[]): Participant[] {
  const out: Participant[] = [];
  for (const row of items) {
    if (row.state !== 'registered') continue;
    out.push({
      key: row.reservation_id,
      reservationId: row.reservation_id,
      guestId: null,
      label: `Alumnus ${row.alumni_id.slice(0, 8)}`,
    });
    for (const guest of row.guests) {
      if (guest.state !== 'reserved') continue;
      out.push({
        key: guest.id,
        reservationId: row.reservation_id,
        guestId: guest.id,
        label: `Guest: ${guest.display_name}`,
      });
    }
  }
  return out;
}

const sameParticipant = (row: AlumniCheckIn, p: Participant) =>
  row.reservation_id === p.reservationId && (row.guest_id ?? null) === p.guestId;

export function evidenceFor(
  evidence: AlumniCheckIn[],
  p: Participant,
): { valid: AlumniCheckIn | null; corrected: boolean } {
  const mine = evidence.filter((row) => sameParticipant(row, p));
  const voided = new Set(mine.filter((row) => row.kind === 'CORRECTION').map((row) => row.corrects_id));
  const originals = mine.filter((row) => row.kind === 'EVIDENCE');
  const valid = originals.find((row) => !voided.has(row.check_in_id)) ?? null;
  return { valid, corrected: originals.some((row) => voided.has(row.check_in_id)) };
}

/** Merge a server row into the session evidence list (replays return the same id). */
export function mergeEvidence(evidence: AlumniCheckIn[], row: AlumniCheckIn): AlumniCheckIn[] {
  return evidence.some((e) => e.check_in_id === row.check_in_id) ? evidence : [...evidence, row];
}
