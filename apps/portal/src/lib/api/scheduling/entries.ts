/**
 * Scheduling API - Entries, Views, Support Data & Transport
 */

import { backendApi } from '../backendApi';
import { fetchAllTransportRouteRows } from '../transport-route-pages';
import { fetchAllTransportAssignmentRows } from '../transport-assignment-pages';
import { fetchAllTransportVehicleRows } from '../transport-vehicle-pages';
import { fetchAllBoardingRows } from '../boarding-pagination-helper';
import type {
  TimetableEntry,
  ScheduleClass,
  ScheduleSubject,
  ScheduleTeacher,
  ScheduleRoom,
  TransportRoute,
  TransportVehicle,
  TransportAssignment,
} from './timetables';
import { fetchActiveTimetable } from './timetables';
import { fetchAllNumberedRows } from './numbered-pages';
import { fetchAllRows } from '../pagination';
import { fetchAllTimetableEntryRows } from './entry-pages';
import { fetchAllSubjectRows } from '../subject-pages';

// ============================================================================
// TIMETABLE ENTRIES
// ============================================================================

type CreateEntryInput = Omit<
  TimetableEntry,
  'id' | 'tenant_id' | 'created_at' | 'updated_at' | 'class_sections' | 'subjects' | 'staff'
>;

/**
 * Fetch timetable entries.
 */
export async function fetchTimetableEntries(
  timetableId?: string,
  classSectionId?: string,
  teacherId?: string,
  dayOfWeek?: string,
  pageSize = 100,
): Promise<TimetableEntry[]> {
  return fetchAllTimetableEntryRows<TimetableEntry>(
    '/timetables/entries',
    { timetableId, classSectionId, teacherId, dayOfWeek },
    pageSize,
  );
}

/**
 * Alias for fetchTimetableEntries (old naming).
 */
export async function fetchTimetableSlots(): Promise<TimetableEntry[]> {
  const active = await fetchActiveTimetable();
  if (!active) return [];
  return fetchTimetableEntries(active.id);
}

/**
 * Create a timetable entry.
 */
export async function createTimetableEntry(
  input: CreateEntryInput
): Promise<TimetableEntry> {
  const { data } = await backendApi.post<TimetableEntry>(
    '/timetables/entries',
    input
  );
  return data;
}

/**
 * Alias for createTimetableEntry (old naming).
 */
export async function createTimetableSlot(
  input: CreateEntryInput
): Promise<TimetableEntry> {
  return createTimetableEntry(input);
}

/**
 * Bulk create timetable entries.
 */
export async function bulkCreateTimetableSlots(
  entries: CreateEntryInput[]
): Promise<{ count: number }> {
  const { data } = await backendApi.post<{ count: number }>(
    '/timetables/entries/bulk',
    entries
  );
  return data;
}

/**
 * Update a timetable entry.
 */
export async function updateTimetableEntry(
  id: string,
  input: Partial<CreateEntryInput>
): Promise<TimetableEntry> {
  const { data } = await backendApi.patch<TimetableEntry>(
    `/timetables/entries/${id}`,
    input
  );
  return data;
}

/**
 * Delete a timetable entry.
 */
export async function deleteTimetableEntry(id: string): Promise<void> {
  await backendApi.delete(`/timetables/entries/${id}`);
}

/**
 * Clear all entries from a timetable.
 */
export async function clearTimetable(timetableId: string): Promise<void> {
  await backendApi.post(`/timetables/${timetableId}/clear`);
}

// ============================================================================
// SCHEDULE VIEWS
// ============================================================================

/**
 * Get teacher's schedule from active timetable.
 */
export async function getTeacherSchedule(
  teacherId: string
): Promise<TimetableEntry[]> {
  const { data } = await backendApi.get<TimetableEntry[]>(
    `/timetables/teacher/${teacherId}/schedule`
  );
  return data;
}

/**
 * Get class schedule from active timetable.
 */
export async function getClassSchedule(
  classSectionId: string
): Promise<TimetableEntry[]> {
  const { data } = await backendApi.get<TimetableEntry[]>(
    `/timetables/class/${classSectionId}/schedule`
  );
  return data;
}

// ============================================================================
// SCHEDULING SUPPORT DATA
// ============================================================================

export async function fetchScheduleClasses(pageSize = 100): Promise<ScheduleClass[]> {
  return fetchAllRows<ScheduleClass>((after) =>
    backendApi.get<ScheduleClass[]>('/classes/sections', {
      params: { limit: pageSize, ...(after ? { after } : {}) },
    })
  );
}

export async function fetchScheduleCreatorClasses(): Promise<ScheduleClass[]> {
  return fetchScheduleClasses();
}

export async function fetchScheduleSubjects(): Promise<ScheduleSubject[]> {
  return fetchAllSubjectRows<ScheduleSubject>();
}

export async function fetchScheduleCreatorSubjects(): Promise<ScheduleSubject[]> {
  return fetchScheduleSubjects();
}

export async function fetchScheduleTeachers(): Promise<ScheduleTeacher[]> {
  // The staff endpoint filters teaching staff via `isTeachingStaff`; the legacy
  // `role` query param is not whitelisted (400).
  return fetchAllNumberedRows<ScheduleTeacher>('/staff', { isTeachingStaff: true });
}

export async function fetchScheduleCreatorTeachers(): Promise<ScheduleTeacher[]> {
  return fetchScheduleTeachers();
}

export async function fetchScheduleRooms(): Promise<ScheduleRoom[]> {
  return fetchAllBoardingRows<ScheduleRoom>('/boarding/rooms');
}

// ============================================================================
// TRANSPORT
// ============================================================================

export async function fetchTransportRoutes(): Promise<TransportRoute[]> {
  return fetchAllTransportRouteRows<TransportRoute>();
}

export async function createTransportRoute(
  input: Omit<TransportRoute, 'id'>
): Promise<TransportRoute> {
  const { data } = await backendApi.post<TransportRoute>('/transport/routes', input);
  return data;
}

export async function updateTransportRoute(
  id: string,
  input: Partial<TransportRoute>
): Promise<TransportRoute> {
  const { data } = await backendApi.patch<TransportRoute>(`/transport/routes/${id}`, input);
  return data;
}

export async function fetchTransportVehicles(): Promise<TransportVehicle[]> {
  return fetchAllTransportVehicleRows<TransportVehicle>();
}

export async function fetchTransportAssignments(): Promise<TransportAssignment[]> {
  return fetchAllTransportAssignmentRows<TransportAssignment>();
}

// ============================================================================
// SCHEDULE CREATOR (direct DB replacement helpers)
// ============================================================================

export interface ActiveTimetableInfo {
  id: string;
  name: string;
  academic_year_id: string;
}

export async function fetchActiveTimetableInfo(): Promise<ActiveTimetableInfo | null> {
  const { data } = await backendApi.get<ActiveTimetableInfo | null>('/timetables/active');
  return data;
}

export interface ScheduleCreatorEntry {
  id: string;
  class_section_id?: string;
  subject_id?: string;
  teacher_id?: string | null;
  day_of_week: string;
  period_number: number;
  start_time: string;
  end_time: string;
  room?: string | null;
  // The backend create/list include join returns `class_sections` (the related
  // class_sections row), NOT `classes` — reading `classes` left the class
  // column permanently blank. (R39-04)
  class_sections?: { name?: string | null } | null;
  /**
   * @deprecated The backend never returns `classes` for timetable entries; the
   * include join is keyed `class_sections`. Retained only so the legacy
   * AdvancedScheduling read still type-checks — new reads must use
   * `class_sections`. (R39-04)
   */
  classes?: { name?: string | null } | null;
  subjects?: { code?: string | null; name?: string | null } | null;
  staff?: { id?: string; profiles?: { full_name?: string | null } | null } | null;
}

export function fetchScheduleCreatorEntries(
  timetableId: string,
  pageSize = 100,
): Promise<ScheduleCreatorEntry[]> {
  return fetchAllTimetableEntryRows('/timetables/entries', { timetableId }, pageSize);
}

export interface CreateScheduleEntryInput {
  timetable_id: string;
  class_id: string;
  subject_id: string;
  teacher_id?: string | null;
  day_of_week: string;
  period_number: number;
  start_time: string;
  end_time: string;
  room?: string | null;
}

export async function createScheduleEntry(input: CreateScheduleEntryInput): Promise<ScheduleCreatorEntry> {
  // The backend CreateTimetableEntryDto whitelists `class_section_id` (NOT
  // `class_id`) under forbidNonWhitelisted — posting the raw `class_id` 400'd
  // every create. Map it to the contract field and keep the required
  // period_number. (R39-04)
  const { class_id, ...rest } = input;
  const payload = { ...rest, class_section_id: class_id };
  const { data } = await backendApi.post<ScheduleCreatorEntry>('/timetables/entries', payload);
  return data;
}

// ============================================================================
// ADVANCED SCHEDULING (direct DB replacement helpers)
// ============================================================================

export function fetchAllTimetableEntries(pageSize = 100): Promise<ScheduleCreatorEntry[]> {
  return fetchAllTimetableEntryRows('/timetables/entries/all', {}, pageSize);
}
