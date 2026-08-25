/**
 * Timetable API - Teacher Assignments, Conflicts & Constants
 */

import { backendApi } from '../backendApi';
import type { TimetableEntryWithDetails } from './entries';
import { dayNumberToName } from './entries';
import { fetchAllSubjectRows } from '../subject-pages';

// ============================================
// Teacher Course/Subject Assignment
// ============================================

export interface Subject { id: string; name: string; code: string; category: string | null; }
export interface ClassWithGrade { id: string; name: string; code: string | null; grade_levels: { name: string } | null; }

export async function fetchAvailableSubjects(_tenantId?: string): Promise<Subject[]> { return fetchAllSubjectRows<Subject>(); }
// GET /classes is paginated; unwrap the `{ data, meta }` envelope so the teacher
// course-assignment Select receives an array, not the envelope object.
export async function fetchAvailableClasses(_tenantId?: string): Promise<ClassWithGrade[]> { const { data } = await backendApi.get<ClassWithGrade[] | { data?: ClassWithGrade[] }>('/classes'); return Array.isArray(data) ? data : (data?.data ?? []); }
export async function getStaffIdFromUserId(userId: string): Promise<string | undefined> { const { data } = await backendApi.get<{ id: string } | null>(`/staff/by-user/${userId}`); return data?.id; }
// Backend exposes the caller's subjects at GET /teacher/subjects (teacher derived
// from the JWT); there is no /timetables/teacher/:id/subjects route. userId is
// kept for signature compatibility but the backend scopes to the caller.
export async function fetchTeacherSubjects(_userId: string): Promise<Subject[]> { const { data } = await backendApi.get<Subject[]>(`/teacher/subjects`); return data; }
export async function getActiveTimetableId(_tenantId?: string): Promise<string | undefined> { const { data } = await backendApi.get<{ id: string } | null>('/timetables/active'); return data?.id; }

export async function assignTeacherToSubject(userId: string, subjectId: string, classId: string, _tenantId?: string, timetableId?: string): Promise<TimetableEntryWithDetails | null> {
  const { data } = await backendApi.post<TimetableEntryWithDetails | null>('/timetables/assign-teacher', { userId, subjectId, classId, timetableId }); return data;
}

// ============================================
// Student Enrollment Lookup
// ============================================

export async function getStudentClassSectionId(studentId: string, _tenantId?: string): Promise<string | null> {
  const { data } = await backendApi.get<{ class_section_id: string } | null>(`/students/${studentId}/class-section`); return data?.class_section_id ?? null;
}

// ============================================
// Comprehensive Conflict Detection
// ============================================

export interface ConflictCheckInput { tenantId: string; class_section_id: string; subject_id?: string | null; teacher_id?: string | null; room?: string | null; day_of_week: string; start_time: string; end_time: string; excludeEntryId?: string; }

export async function checkSlotConflicts(input: ConflictCheckInput): Promise<string[]> {
  // Send only the DTO-whitelisted fields — tenantId is server-derived from the
  // JWT and forbidNonWhitelisted rejects the raw input's extra keys (tenantId).
  const body = {
    class_section_id: input.class_section_id,
    day_of_week: input.day_of_week,
    start_time: input.start_time,
    end_time: input.end_time,
    ...(input.teacher_id ? { teacher_id: input.teacher_id } : {}),
    ...(input.excludeEntryId ? { excludeEntryId: input.excludeEntryId } : {}),
  };
  const { data } = await backendApi.post<string[]>('/timetables/check-slot-conflicts', body); return data;
}

// ============================================
// Available Slots
// ============================================

export interface AvailableSlot { start: string; end: string; name: string; }

export const STANDARD_PERIODS: AvailableSlot[] = [
  { start: '08:00', end: '08:40', name: 'Period 1' }, { start: '08:40', end: '09:20', name: 'Period 2' },
  { start: '09:20', end: '10:00', name: 'Period 3' }, { start: '10:00', end: '10:20', name: 'Break' },
  { start: '10:20', end: '11:00', name: 'Period 4' }, { start: '11:00', end: '11:40', name: 'Period 5' },
  { start: '11:40', end: '12:20', name: 'Period 6' }, { start: '12:20', end: '13:00', name: 'Lunch' },
  { start: '13:00', end: '13:40', name: 'Period 7' }, { start: '13:40', end: '14:20', name: 'Period 8' },
];

export async function fetchAvailableSlots(_tenantId: string, classId: string, teacherId: string, dayOfWeek: string | number): Promise<AvailableSlot[]> {
  const dayName = typeof dayOfWeek === 'number' ? dayNumberToName(dayOfWeek) : dayOfWeek.toLowerCase();
  const { data } = await backendApi.get<AvailableSlot[]>('/timetables/available-slots', { params: { classId, teacherId, dayOfWeek: dayName } }); return data;
}

// ============================================
// Constants
// ============================================

export const DAYS_OF_WEEK = [
  { value: 'monday', label: 'Monday' }, { value: 'tuesday', label: 'Tuesday' },
  { value: 'wednesday', label: 'Wednesday' }, { value: 'thursday', label: 'Thursday' },
  { value: 'friday', label: 'Friday' }, { value: 'saturday', label: 'Saturday' },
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
