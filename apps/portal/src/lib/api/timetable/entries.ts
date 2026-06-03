/**
 * Timetable API - Types, Fetch & Mutation Functions
 */

import { backendApi } from '../backendApi';

// ============================================
// Types
// ============================================

export interface TimetableEntryWithDetails {
  id: string; tenant_id: string; timetable_id: string; class_section_id: string;
  subject_id?: string | null; teacher_id?: string | null; day_of_week: string;
  start_time: string; end_time: string; room?: string | null; period_number?: number | null;
  created_at: string; updated_at: string;
  classes?: { id: string; name: string; grade_levels?: { name: string } | null } | null;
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
  const params: Record<string, string> = {};
  if (filters?.classId) params.classId = filters.classId;
  if (filters?.teacherId) params.teacherId = filters.teacherId;
  if (filters?.dayOfWeek) params.dayOfWeek = typeof filters.dayOfWeek === 'number' ? dayNumberToName(filters.dayOfWeek) : filters.dayOfWeek;
  const { data } = await backendApi.get<TimetableEntryWithDetails[]>('/timetable/entries', { params }); return data;
}

export async function fetchClassTimetable(classId: string): Promise<TimetableEntryWithDetails[]> { const { data } = await backendApi.get<TimetableEntryWithDetails[]>(`/timetable/class/${classId}`); return data; }
export async function fetchTeacherTimetable(userId: string): Promise<TimetableEntryWithDetails[]> { const { data } = await backendApi.get<TimetableEntryWithDetails[]>(`/timetable/teacher/${userId}`); return data; }
export async function fetchStudentTimetable(studentId: string): Promise<TimetableEntryWithDetails[]> { const { data } = await backendApi.get<TimetableEntryWithDetails[]>(`/timetable/student/${studentId}`); return data; }

// ============================================
// Mutation Functions
// ============================================

export async function createTimetableEntry(data: Omit<TimetableEntryFormData, 'class_section_id'> & { class_section_id?: string; class_id?: string }, _tenantId?: string): Promise<TimetableEntryWithDetails> {
  const payload = { ...data, day_of_week: typeof data.day_of_week === 'number' ? dayNumberToName(data.day_of_week as unknown as number) : data.day_of_week };
  const { data: result } = await backendApi.post<TimetableEntryWithDetails>('/timetable/entries', payload); return result;
}

export async function updateTimetableEntry(id: string, data: Partial<TimetableEntryFormData>): Promise<TimetableEntryWithDetails> {
  const updateData: Record<string, unknown> = { ...data };
  if (data.day_of_week && typeof data.day_of_week === 'number') updateData.day_of_week = dayNumberToName(data.day_of_week as unknown as number);
  const { data: result } = await backendApi.patch<TimetableEntryWithDetails>(`/timetable/entries/${id}`, updateData); return result;
}

export async function deleteTimetableEntry(id: string): Promise<void> { await backendApi.delete(`/timetable/entries/${id}`); }

export async function bulkCreateTimetableEntries(entries: Array<Omit<TimetableEntryFormData, 'class_section_id'> & { class_section_id?: string }>, _tenantId?: string): Promise<TimetableEntryWithDetails[]> {
  const processedEntries = entries.map(entry => ({ ...entry, day_of_week: typeof entry.day_of_week === 'number' ? dayNumberToName(entry.day_of_week as unknown as number) : entry.day_of_week }));
  const { data } = await backendApi.post<TimetableEntryWithDetails[]>('/timetable/entries/bulk', processedEntries); return data;
}

export async function clearClassTimetable(classId: string): Promise<void> { await backendApi.delete(`/timetable/class/${classId}/clear`); }

export async function checkTimetableConflict(data: { classId?: string; teacherId?: string; dayOfWeek: string; startTime: string; endTime: string; excludeId?: string }): Promise<boolean> {
  const { data: result } = await backendApi.post<{ hasConflict: boolean }>('/timetable/check-conflict', data); return result.hasConflict;
}

export async function getTimetableStats(classId?: string): Promise<{ totalEntries: number; byDay: Record<string, number>; uniqueSubjects: number }> {
  const { data } = await backendApi.get<{ totalEntries: number; byDay: Record<string, number>; uniqueSubjects: number }>('/timetable/stats', { params: classId ? { classId } : undefined }); return data;
}
