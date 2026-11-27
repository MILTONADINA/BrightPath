/**
 * Presentation-only pre-publication checks for the timetable builder
 * (US-87.4). They explain likely refusals before the user tries to publish;
 * the backend revalidates every reference and interval and stays authoritative.
 */
import type { ExamComponentRow, ExamVenueRow, TimetableSlotRow } from './types';
import { describeVenue } from './venues';

export type ConflictCause =
  | 'missing_interval'
  | 'invalid_interval'
  | 'missing_component'
  | 'unknown_component'
  | 'component_offering_mismatch'
  | 'duplicate_component'
  | 'missing_venue'
  | 'unknown_venue'
  | 'venue_unschedulable'
  | 'venue_evidence_unreadable'
  | 'venue_overlap'
  | 'offering_overlap';

export interface SlotConflict {
  slotId: string;
  cause: ConflictCause;
  /** Blocking causes disable publication of the slot in this UI. */
  severity: 'blocking' | 'warning';
  message: string;
  relatedSlotId?: string;
}

function interval(slot: TimetableSlotRow): [number, number] | null {
  if (!slot.start_instant || !slot.end_instant) return null;
  const start = Date.parse(slot.start_instant);
  const end = Date.parse(slot.end_instant);
  return Number.isNaN(start) || Number.isNaN(end) ? null : [start, end];
}

function overlaps(a: [number, number], b: [number, number]): boolean {
  return a[0] < b[1] && b[0] < a[1];
}

export function detectSlotConflicts(
  slots: TimetableSlotRow[],
  components: ExamComponentRow[],
  venues: ExamVenueRow[],
  now: Date = new Date(),
): SlotConflict[] {
  const out: SlotConflict[] = [];
  const componentById = new Map(components.map((c) => [c.id, c]));
  const venueById = new Map(venues.map((v) => [v.id, v]));
  const componentUse = new Map<string, string>();

  for (const slot of slots) {
    const add = (
      cause: ConflictCause,
      message: string,
      severity: SlotConflict['severity'] = 'blocking',
      relatedSlotId?: string,
    ) => out.push({ slotId: slot.id, cause, severity, message, relatedSlotId });

    const span = interval(slot);
    if (!span) add('missing_interval', 'No canonical start and end instant.');
    else if (span[1] <= span[0])
      add('invalid_interval', 'End is not after start.');

    if (!slot.component_id) {
      add('missing_component', 'No exam component is bound to this slot.');
    } else {
      const component = componentById.get(slot.component_id);
      if (!component) {
        add('unknown_component', 'The bound component is not in this exam period.');
      } else if (component.course_offering_id !== slot.course_offering_id) {
        add(
          'component_offering_mismatch',
          'The component belongs to a different course offering.',
        );
      }
      const prior = componentUse.get(slot.component_id);
      if (prior) {
        add(
          'duplicate_component',
          'Another slot already schedules this same component.',
          'blocking',
          prior,
        );
      } else componentUse.set(slot.component_id, slot.id);
    }

    if (!slot.exam_venue_id) {
      add('missing_venue', 'No venue is assigned.');
    } else {
      const venue = venueById.get(slot.exam_venue_id);
      if (!venue) {
        add('unknown_venue', 'The assigned venue is not available to you.');
      } else {
        const status = describeVenue(venue, now);
        if (!status.evidenceReadable) {
          add(
            'venue_evidence_unreadable',
            'Venue evidence cannot be read here; the server checks safety and accessibility evidence at publish.',
            'warning',
          );
        } else if (!status.schedulable) {
          add('venue_unschedulable', status.reason ?? 'Venue is unschedulable.');
        }
      }
    }
  }

  for (let i = 0; i < slots.length; i += 1) {
    for (let j = i + 1; j < slots.length; j += 1) {
      const a = slots[i];
      const b = slots[j];
      const sa = interval(a);
      const sb = interval(b);
      if (!sa || !sb || !overlaps(sa, sb)) continue;
      if (a.exam_venue_id && a.exam_venue_id === b.exam_venue_id) {
        out.push({
          slotId: b.id,
          cause: 'venue_overlap',
          severity: 'blocking',
          message: 'The same venue is booked for an overlapping interval.',
          relatedSlotId: a.id,
        });
      }
      if (a.course_offering_id && a.course_offering_id === b.course_offering_id) {
        out.push({
          slotId: b.id,
          cause: 'offering_overlap',
          severity: 'warning',
          message:
            'Two components of the same course overlap; candidates would sit both at once.',
          relatedSlotId: a.id,
        });
      }
    }
  }
  return out;
}

export function hasBlockingConflict(
  slotId: string,
  conflicts: SlotConflict[],
): boolean {
  return conflicts.some((c) => c.slotId === slotId && c.severity === 'blocking');
}
