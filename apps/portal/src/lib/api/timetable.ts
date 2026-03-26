/**
 * Timetable API Service
 *
 * Handles timetable entries and scheduling.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface TimetableEntryWithDetails {
  id: string;
  tenant_id: string;
  timetable_id: string;
  class_section_id: string;
  subject_id?: string | null;
  teacher_id?: string | null;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room?: string | null;
  period_number?: number | null;
  created_at: string;
  updated_at: string;
  classes?: { id: string; name: string; grade_levels?: { name: string } | null } | null;
  subjects?: { id: string; name: string; code: string } | null;
  staff?: {
    id: string;
    profile_id: string | null;
    profiles?: { id: string; full_name: string; email: string } | null;
  } | null;
}

export interface TimetableEntryFormData {
  timetable_id: string;
  class_section_id: string;
  subject_id: string | null;
  teacher_id: string | null;
  room: string | null;
  day_of_week: string;
  period_number: number;
  start_time: string;
  end_time: string;
}

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
type DayName = (typeof DAY_NAMES)[number];

export function dayNumberToName(dayNum: number): DayName {
  const idx = dayNum === 0 ? 0 : dayNum;
  return DAY_NAMES[idx % 7];
}

export function dayNameToNumber(dayName: string): number {
  const idx = DAY_NAMES.indexOf(dayName.toLowerCase() as DayName);
  return idx === 0 ? 7 : idx;
}

// ============================================
// Fetch Functions
// ============================================

export async function fetchTimetableEntries(filters?: {
  classId?: string;
  teacherId?: string;
  dayOfWeek?: string | number;
}): Promise<TimetableEntryWithDetails[]> {
  const params: Record<string, string> = {};
  if (filters?.classId) params.classId = filters.classId;
  if (filters?.teacherId) params.teacherId = filters.teacherId;
  if (filters?.dayOfWeek) {
    params.dayOfWeek =
      typeof filters.dayOfWeek === 'number'
        ? dayNumberToName(filters.dayOfWeek)
        : filters.dayOfWeek;
  }

  const { data } = await backendApi.get<TimetableEntryWithDetails[]>('/timetable/entries', {
    params,
  });
  return data;
}

export async function fetchClassTimetable(classId: string): Promise<TimetableEntryWithDetails[]> {
  const { data } = await backendApi.get<TimetableEntryWithDetails[]>(
    `/timetable/class/${classId}`
  );
  return data;
}

export async function fetchTeacherTimetable(userId: string): Promise<TimetableEntryWithDetails[]> {
  const { data } = await backendApi.get<TimetableEntryWithDetails[]>(
    `/timetable/teacher/${userId}`
  );
  return data;
}

export async function fetchStudentTimetable(studentId: string): Promise<TimetableEntryWithDetails[]> {
  const { data } = await backendApi.get<TimetableEntryWithDetails[]>(
    `/timetable/student/${studentId}`
  );
  return data;
}

// ============================================
// Mutation Functions
// ============================================

export async function createTimetableEntry(
  data: Omit<TimetableEntryFormData, 'class_section_id'> & { class_section_id?: string; class_id?: string },
  _tenantId?: string
): Promise<TimetableEntryWithDetails> {
  const payload = {
    ...data,
    day_of_week:
      typeof data.day_of_week === 'number'
        ? dayNumberToName(data.day_of_week as unknown as number)
        : data.day_of_week,
  };
  const { data: result } = await backendApi.post<TimetableEntryWithDetails>(
    '/timetable/entries',
    payload
  );
  return result;
}

export async function updateTimetableEntry(
  id: string,
  data: Partial<TimetableEntryFormData>
): Promise<TimetableEntryWithDetails> {
  const updateData: Record<string, unknown> = { ...data };
  if (data.day_of_week && typeof data.day_of_week === 'number') {
    updateData.day_of_week = dayNumberToName(data.day_of_week as unknown as number);
  }

  const { data: result } = await backendApi.patch<TimetableEntryWithDetails>(
    `/timetable/entries/${id}`,
    updateData
  );
  return result;
}

export async function deleteTimetableEntry(id: string): Promise<void> {
  await backendApi.delete(`/timetable/entries/${id}`);
}

export async function bulkCreateTimetableEntries(
  entries: Array<Omit<TimetableEntryFormData, 'class_section_id'> & { class_section_id?: string }>,
  _tenantId?: string
): Promise<TimetableEntryWithDetails[]> {
  const processedEntries = entries.map((entry) => ({
    ...entry,
    day_of_week:
      typeof entry.day_of_week === 'number'
        ? dayNumberToName(entry.day_of_week as unknown as number)
        : entry.day_of_week,
  }));

  const { data } = await backendApi.post<TimetableEntryWithDetails[]>(
    '/timetable/entries/bulk',
    processedEntries
  );
  return data;
}

export async function clearClassTimetable(classId: string): Promise<void> {
  await backendApi.delete(`/timetable/class/${classId}/clear`);
}

export async function checkTimetableConflict(data: {
  classId?: string;
  teacherId?: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  excludeId?: string;
}): Promise<boolean> {
  const { data: result } = await backendApi.post<{ hasConflict: boolean }>(
    '/timetable/check-conflict',
    data
  );
  return result.hasConflict;
}

export async function getTimetableStats(
  classId?: string
): Promise<{ totalEntries: number; byDay: Record<string, number>; uniqueSubjects: number }> {
  const { data } = await backendApi.get<{
    totalEntries: number;
    byDay: Record<string, number>;
    uniqueSubjects: number;
  }>('/timetable/stats', { params: classId ? { classId } : undefined });
  return data;
}

// ============================================
// Teacher Course/Subject Assignment
// ============================================

export interface Subject {
  id: string;
  name: string;
  code: string;
  category: string | null;
}

export interface ClassWithGrade {
  id: string;
  name: string;
  code: string | null;
  grade_levels: { name: string } | null;
}

export async function fetchAvailableSubjects(_tenantId?: string): Promise<Subject[]> {
  const { data } = await backendApi.get<Subject[]>('/academic/subjects');
  return data;
}

export async function fetchAvailableClasses(_tenantId?: string): Promise<ClassWithGrade[]> {
  const { data } = await backendApi.get<ClassWithGrade[]>('/classes');
  return data;
}

export async function getStaffIdFromUserId(userId: string): Promise<string | undefined> {
  const { data } = await backendApi.get<{ id: string } | null>(`/staff/by-user/${userId}`);
  return data?.id;
}

export async function fetchTeacherSubjects(userId: string): Promise<Subject[]> {
  const { data } = await backendApi.get<Subject[]>(`/timetable/teacher/${userId}/subjects`);
  return data;
}

export async function getActiveTimetableId(_tenantId?: string): Promise<string | undefined> {
  const { data } = await backendApi.get<{ id: string } | null>('/timetable/active');
  return data?.id;
}

export async function assignTeacherToSubject(
  userId: string,
  subjectId: string,
  classId: string,
  _tenantId?: string,
  timetableId?: string
): Promise<TimetableEntryWithDetails | null> {
  const { data } = await backendApi.post<TimetableEntryWithDetails | null>(
    '/timetable/assign-teacher',
    { userId, subjectId, classId, timetableId }
  );
  return data;
}

// ============================================
// Student Enrollment Lookup
// ============================================

export async function getStudentClassSectionId(
  studentId: string,
  _tenantId?: string
): Promise<string | null> {
  const { data } = await backendApi.get<{ class_section_id: string } | null>(
    `/students/${studentId}/class-section`
  );
  return data?.class_section_id ?? null;
}

// ============================================
// Comprehensive Conflict Detection
// ============================================

export interface ConflictCheckInput {
  tenantId: string;
  class_section_id: string;
  subject_id?: string | null;
  teacher_id?: string | null;
  room?: string | null;
  day_of_week: string;
  start_time: string;
  end_time: string;
  excludeEntryId?: string;
}

export async function checkSlotConflicts(input: ConflictCheckInput): Promise<string[]> {
  const { data } = await backendApi.post<string[]>('/timetable/check-slot-conflicts', input);
  return data;
}

// ============================================
// Available Slots
// ============================================

export interface AvailableSlot {
  start: string;
  end: string;
  name: string;
}

export const STANDARD_PERIODS: AvailableSlot[] = [
  { start: '08:00', end: '08:40', name: 'Period 1' },
  { start: '08:40', end: '09:20', name: 'Period 2' },
  { start: '09:20', end: '10:00', name: 'Period 3' },
  { start: '10:00', end: '10:20', name: 'Break' },
  { start: '10:20', end: '11:00', name: 'Period 4' },
  { start: '11:00', end: '11:40', name: 'Period 5' },
  { start: '11:40', end: '12:20', name: 'Period 6' },
  { start: '12:20', end: '13:00', name: 'Lunch' },
  { start: '13:00', end: '13:40', name: 'Period 7' },
  { start: '13:40', end: '14:20', name: 'Period 8' },
];

export async function fetchAvailableSlots(
  _tenantId: string,
  classId: string,
  teacherId: string,
  dayOfWeek: string | number
): Promise<AvailableSlot[]> {
  const dayName = typeof dayOfWeek === 'number' ? dayNumberToName(dayOfWeek) : dayOfWeek.toLowerCase();
  const { data } = await backendApi.get<AvailableSlot[]>('/timetable/available-slots', {
    params: { classId, teacherId, dayOfWeek: dayName },
  });
  return data;
}

// ============================================
// Constants
// ============================================

export const DAYS_OF_WEEK = [
  { value: 'monday', label: 'Monday' },
  { value: 'tuesday', label: 'Tuesday' },
  { value: 'wednesday', label: 'Wednesday' },
  { value: 'thursday', label: 'Thursday' },
  { value: 'friday', label: 'Friday' },
  { value: 'saturday', label: 'Saturday' },
  { value: 'sunday', label: 'Sunday' },
] as const;

export const PERIOD_OPTIONS = [
  { start_time: '08:00', end_time: '08:40', label: 'Period 1 (8:00 - 8:40)' },
  { start_time: '08:40', end_time: '09:20', label: 'Period 2 (8:40 - 9:20)' },
  { start_time: '09:20', end_time: '10:00', label: 'Period 3 (9:20 - 10:00)' },
  { start_time: '10:00', end_time: '10:20', label: 'Break (10:00 - 10:20)' },
  { start_time: '10:20', end_time: '11:00', label: 'Period 4 (10:20 - 11:00)' },
  { start_time: '11:00', end_time: '11:40', label: 'Period 5 (11:00 - 11:40)' },
  { start_time: '11:40', end_time: '12:20', label: 'Period 6 (11:40 - 12:20)' },
  { start_time: '12:20', end_time: '13:00', label: 'Lunch (12:20 - 13:00)' },
  { start_time: '13:00', end_time: '13:40', label: 'Period 7 (13:00 - 13:40)' },
  { start_time: '13:40', end_time: '14:20', label: 'Period 8 (13:40 - 14:20)' },
] as const;
