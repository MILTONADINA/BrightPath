/**
 * Shared form-state shape and helpers for the timetable SlotDialog.
 * Extracted to keep SlotDialog.tsx under the portal 300-line limit.
 */

import { STANDARD_PERIODS } from "@/types/timetable";

export interface SlotFormState {
  class_section_id: string;
  subject_id: string;
  teacher_id: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room: string;
  period_number: number;
}

export const emptySlotForm: SlotFormState = {
  class_section_id: "",
  subject_id: "",
  teacher_id: "",
  day_of_week: "monday",
  start_time: "",
  end_time: "",
  room: "",
  period_number: 1,
};

/**
 * Maps a start_time onto its 1-based position in STANDARD_PERIODS.
 * CreateTimetableEntryDto requires period_number (NOT-NULL Int >= 1), so any
 * slot whose start_time matches a standard period carries the right number;
 * otherwise we default to 1.
 */
export const periodNumberForStart = (startTime: string): number => {
  const idx = STANDARD_PERIODS.findIndex((p) => p.start_time === startTime);
  return idx >= 0 ? idx + 1 : 1;
};
