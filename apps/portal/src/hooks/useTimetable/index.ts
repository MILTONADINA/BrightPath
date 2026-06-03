/**
 * Timetable hooks (barrel)
 */

export type {
  TimetableEntryWithDetails,
  TimetableEntryFormData,
  ConflictCheckInput,
  AvailableSlot,
  TimetableSlotWithDetails,
  TimetableSlotFormData,
  ClassBasic,
  SubjectBasic,
  ProfileBasic,
} from './queries';

export {
  DAYS_OF_WEEK,
  PERIOD_OPTIONS,
  STANDARD_PERIODS,
  dayNumberToName,
  dayNameToNumber,
  useTimetableSlots,
  useClassTimetable,
  useTeacherTimetable,
  useStudentTimetable,
  useAvailableSlots,
} from './queries';

export {
  useCreateTimetableSlot,
  useUpdateTimetableSlot,
  useDeleteTimetableSlot,
  useBulkCreateTimetableSlots,
} from './mutations';
