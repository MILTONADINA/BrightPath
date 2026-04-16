export interface TimetableSlot {
  day_of_week: number;
  start_time: string;
  end_time: string;
  courses?: { name: string; code?: string } | null;
  teacher_id?: string | null;
  staff?: { profiles: { full_name: string } }[] | null;
  room?: string | null;
}

export const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export const DAY_MAP: Record<number, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
  7: "Sunday",
};
