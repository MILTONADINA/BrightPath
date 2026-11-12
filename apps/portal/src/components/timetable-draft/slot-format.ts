/**
 * Display helpers for school-local draft slots. Times are wall-clock in the school
 * timezone and are shown exactly as entered, never converted to the browser's zone.
 */
import type { TimetableDraftOption, TimetableDraftSlotInput } from '@/hooks/useTimetableDraft';

export const ISO_WEEKDAYS: ReadonlyArray<{ value: number; label: string; short: string }> = [
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
  { value: 7, label: 'Sunday', short: 'Sun' },
];

export function weekdayLabel(day: number): string {
  return ISO_WEEKDAYS.find((d) => d.value === day)?.label ?? `Day ${day}`;
}

/** Anchor id of a slot, used by the validation panel's jump-to-slot links. */
export function slotAnchorId(slotNo: number): string {
  return `timetable-draft-slot-${slotNo}`;
}

export interface SlotNames {
  subject: string;
  section: string;
  room: string | null;
  teachers: string[];
}

function lookup(options: readonly TimetableDraftOption[], id: string | undefined, fallback: string) {
  if (!id) return fallback;
  return options.find((o) => o.id === id)?.label ?? fallback;
}

export function slotNames(
  slot: TimetableDraftSlotInput,
  options: {
    classes: readonly TimetableDraftOption[];
    subjects: readonly TimetableDraftOption[];
    teachers: readonly TimetableDraftOption[];
    rooms: readonly TimetableDraftOption[];
  },
): SlotNames {
  return {
    subject: lookup(options.subjects, slot.subject_id, 'Subject'),
    section: lookup(options.classes, slot.class_section_id, 'Class'),
    room: slot.room_id ? lookup(options.rooms, slot.room_id, 'Room') : null,
    teachers: slot.staff_ids.map((id) => lookup(options.teachers, id, 'Teacher')),
  };
}

/** Screen-reader label, e.g. "Mathematics, Room 4, Monday 08:00 to 08:40 Africa/Nairobi time". */
export function slotAriaLabel(slot: TimetableDraftSlotInput, names: SlotNames, timezone: string): string {
  const parts = [names.subject, names.section];
  if (names.room) parts.push(names.room);
  parts.push(`${weekdayLabel(slot.local_day)} ${slot.local_start} to ${slot.local_end} ${timezone} time`);
  return parts.join(', ');
}

/** Slots in week order (day, start, end), keeping their slot numbers (index + 1). */
export function numberedSlots(slots: readonly TimetableDraftSlotInput[]) {
  return slots
    .map((slot, index) => ({ slot, slotNo: index + 1 }))
    .sort(
      (a, b) =>
        a.slot.local_day - b.slot.local_day ||
        a.slot.local_start.localeCompare(b.slot.local_start) ||
        a.slot.local_end.localeCompare(b.slot.local_end) ||
        a.slotNo - b.slotNo,
    );
}
