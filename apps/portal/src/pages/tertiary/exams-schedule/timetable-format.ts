import type { TimetableSlotRow } from '@/lib/api/tertiary-exams-schedule';

/** Formats the canonical interval in the school's own timezone. */
export function formatSlotInterval(slot: TimetableSlotRow): string {
  if (!slot.start_instant || !slot.end_instant) return 'No interval set';
  const timeZone = slot.school_timezone ?? undefined;
  try {
    const day = new Intl.DateTimeFormat(undefined, {
      timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const time = new Intl.DateTimeFormat(undefined, {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
    });
    const start = new Date(slot.start_instant);
    const end = new Date(slot.end_instant);
    return `${day.format(start)}, ${time.format(start)} to ${time.format(end)}${
      timeZone ? ` (${timeZone})` : ''
    }`;
  } catch {
    return `${slot.start_instant} to ${slot.end_instant}`;
  }
}

export function shortId(id: string | null | undefined): string {
  return id ? id.slice(0, 8) : 'none';
}
