/**
 * Client-side UX checks for draft slot writes. The backend enforces the same limits
 * (and the school policy may set lower ones); these only stop an obviously
 * oversized or malformed request before it is sent.
 */
import {
  TIMETABLE_DRAFT_MAX_SLOTS_PER_REQUEST,
  TIMETABLE_DRAFT_MAX_SLOTS_PER_VERSION,
  type TimetableDraftSlotInput,
} from './types';

export interface TimetableDraftChunk {
  mode: 'replace' | 'append';
  slots: TimetableDraftSlotInput[];
}

/**
 * Split a full slot set into requests of at most 500 slots. The first request
 * replaces the draft's slots; the rest append, so slot numbers follow the list order
 * (slot_no = list index + 1). An empty set is one replace request that clears the draft.
 */
export function chunkDraftSlots(slots: readonly TimetableDraftSlotInput[]): TimetableDraftChunk[] {
  if (slots.length > TIMETABLE_DRAFT_MAX_SLOTS_PER_VERSION) {
    throw new RangeError(
      `A timetable version can hold at most ${TIMETABLE_DRAFT_MAX_SLOTS_PER_VERSION} slots`,
    );
  }
  if (slots.length === 0) return [{ mode: 'replace', slots: [] }];
  const chunks: TimetableDraftChunk[] = [];
  for (let start = 0; start < slots.length; start += TIMETABLE_DRAFT_MAX_SLOTS_PER_REQUEST) {
    chunks.push({
      mode: start === 0 ? 'replace' : 'append',
      slots: slots.slice(start, start + TIMETABLE_DRAFT_MAX_SLOTS_PER_REQUEST),
    });
  }
  return chunks;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** UX-only problems with one slot before it is added to the draft (empty = fine). */
export function slotInputProblems(slot: Partial<TimetableDraftSlotInput>): string[] {
  const problems: string[] = [];
  if (!slot.class_section_id) problems.push('Choose a class.');
  if (!slot.subject_id) problems.push('Choose a subject.');
  if (!slot.local_day || slot.local_day < 1 || slot.local_day > 7) problems.push('Choose a day.');
  if (!slot.local_start || !TIME.test(slot.local_start)) problems.push('Enter a start time (HH:mm).');
  if (!slot.local_end || !TIME.test(slot.local_end)) problems.push('Enter an end time (HH:mm).');
  if (slot.local_start && slot.local_end && TIME.test(slot.local_start) && TIME.test(slot.local_end)
    && slot.local_start >= slot.local_end) {
    problems.push('The end time must be after the start time.');
  }
  if (!slot.local_date_from || !DATE.test(slot.local_date_from)) problems.push('Enter a first date.');
  if (!slot.local_date_to || !DATE.test(slot.local_date_to)) problems.push('Enter a last date.');
  if (slot.local_date_from && slot.local_date_to && slot.local_date_from > slot.local_date_to) {
    problems.push('The last date must not be before the first date.');
  }
  return problems;
}
