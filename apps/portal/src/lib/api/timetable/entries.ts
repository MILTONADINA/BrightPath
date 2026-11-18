/**
 * Timetable API - Types, Fetch & Mutation Functions
 */

import { backendApi } from '../backendApi';
import { fetchAllTimetableEntryRows } from '../scheduling/entry-pages';

// ============================================
// Types
// ============================================

export interface TimetableEntryWithDetails {
  id: string; tenant_id: string; timetable_id: string; class_section_id: string;
  subject_id?: string | null; teacher_id?: string | null; day_of_week: string;
  start_time: string; end_time: string; room?: string | null; period_number?: number | null;
  created_at: string; updated_at: string;
  class_sections?: { id: string; name: string; grade_levels?: { name: string } | null } | null;
  subjects?: { id: string; name: string; code: string } | null;
  staff?: { id: string; profile_id: string | null; profiles?: { id: string; full_name: string; email: string } | null } | null;
}

export interface TimetableEntryFormData {
  timetable_id: string; class_section_id: string; subject_id: string | null;
  teacher_id: string | null; room: string | null; day_of_week: string;
  period_number: number; start_time: string; end_time: string;
}

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
type DayName = (typeof DAY_NAMES)[number];

export function dayNumberToName(dayNum: number): DayName { const idx = dayNum === 0 ? 0 : dayNum; return DAY_NAMES[idx % 7]; }
export function dayNameToNumber(dayName: string): number { const idx = DAY_NAMES.indexOf(dayName.toLowerCase() as DayName); return idx === 0 ? 7 : idx; }

// ============================================
// Fetch Functions
// ============================================

export async function fetchTimetableEntries(filters?: { classId?: string; teacherId?: string; dayOfWeek?: string | number }): Promise<TimetableEntryWithDetails[]> {
  const params: Record<string, unknown> = {};
  // Backend DTO whitelists `classSectionId` (forbidNonWhitelisted → 400 on unknown keys).
  if (filters?.classId) params.classSectionId = filters.classId;
  if (filters?.teacherId) params.teacherId = filters.teacherId;
  if (filters?.dayOfWeek) params.dayOfWeek = typeof filters.dayOfWeek === 'number' ? dayNumberToName(filters.dayOfWeek) : filters.dayOfWeek;
  return fetchAllTimetableEntryRows<TimetableEntryWithDetails>('/timetables/entries', params);
}

export async function fetchClassTimetable(classId: string): Promise<TimetableEntryWithDetails[]> { const { data } = await backendApi.get<TimetableEntryWithDetails[]>(`/timetables/class/${classId}/schedule`); return data; }
export async function fetchTeacherTimetable(userId: string): Promise<TimetableEntryWithDetails[]> { const { data } = await backendApi.get<TimetableEntryWithDetails[]>(`/timetables/teacher/${userId}/schedule`); return data; }
// NOTE: there is no per-student timetable route yet; a student's timetable is their class's schedule. Prefix corrected for consistency pending a backend route.
export async function fetchStudentTimetable(studentId: string): Promise<TimetableEntryWithDetails[]> { const { data } = await backendApi.get<TimetableEntryWithDetails[]>(`/timetables/student/${studentId}`); return data; }

// ============================================
// Mutation Functions
// ============================================

export async function createTimetableEntry(data: Omit<TimetableEntryFormData, 'class_section_id'> & { class_section_id?: string; class_id?: string }, _tenantId?: string): Promise<TimetableEntryWithDetails> {
  const payload = { ...data, day_of_week: typeof data.day_of_week === 'number' ? dayNumberToName(data.day_of_week as unknown as number) : data.day_of_week };
  const { data: result } = await backendApi.post<TimetableEntryWithDetails>('/timetables/entries', payload); return result;
}

export async function updateTimetableEntry(id: string, data: Partial<TimetableEntryFormData>): Promise<TimetableEntryWithDetails> {
  // UpdateTimetableEntryDto whitelists ONLY these (an entry's timetable/section/
  // period are immutable via PATCH). Spreading the full form body sends
  // timetable_id/class_section_id/period_number → forbidNonWhitelisted 400 on
  // every edit. Pick the accepted subset, each only when present (partial update).
  const updateData: Record<string, unknown> = {};
  if (data.subject_id !== undefined) updateData.subject_id = data.subject_id;
  if (data.teacher_id !== undefined) updateData.teacher_id = data.teacher_id;
  if (data.start_time !== undefined) updateData.start_time = data.start_time;
  if (data.end_time !== undefined) updateData.end_time = data.end_time;
  if (data.room !== undefined) updateData.room = data.room;
  if (data.day_of_week !== undefined)
    updateData.day_of_week = typeof data.day_of_week === 'number' ? dayNumberToName(data.day_of_week as unknown as number) : data.day_of_week;
  const { data: result } = await backendApi.patch<TimetableEntryWithDetails>(`/timetables/entries/${id}`, updateData); return result;
}

export async function deleteTimetableEntry(id: string): Promise<void> { await backendApi.delete(`/timetables/entries/${id}`); }

/** A bulk entry may carry its day as a name or as a day number (mapped to the name). */
type BulkTimetableEntryInput = Omit<TimetableEntryFormData, 'class_section_id' | 'day_of_week'> & { class_section_id?: string; day_of_week: string | number };

export async function bulkCreateTimetableEntries(entries: BulkTimetableEntryInput[], _tenantId?: string): Promise<TimetableEntryWithDetails[]> {
  const processedEntries = entries.map(entry => ({ ...entry, day_of_week: typeof entry.day_of_week === 'number' ? dayNumberToName(entry.day_of_week) : entry.day_of_week }));
  const { data } = await backendApi.post<TimetableEntryWithDetails[]>('/timetables/entries/bulk', processedEntries); return data;
}

export async function clearClassTimetable(classId: string): Promise<void> { await backendApi.delete(`/timetables/class/${classId}/clear`); }

export async function checkTimetableConflict(data: { classId?: string; teacherId?: string; dayOfWeek: string; startTime: string; endTime: string; excludeId?: string }): Promise<boolean> {
  const { data: result } = await backendApi.post<{ hasConflict: boolean }>('/timetables/check-conflict', data); return result.hasConflict;
}

export async function getTimetableStats(classId?: string): Promise<{ totalEntries: number; byDay: Record<string, number>; uniqueSubjects: number }> {
  const { data } = await backendApi.get<{ totalEntries: number; byDay: Record<string, number>; uniqueSubjects: number }>('/timetables/stats', { params: classId ? { classId } : undefined }); return data;
}
