/**
 * Scheduling & Transport API Service
 *
 * Handles timetable scheduling and transport management operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES - TIMETABLES
// ============================================================================

export interface Timetable {
  id: string;
  tenant_id: string;
  organization_id: string;
  academic_year_id: string;
  term_id?: string | null;
  name: string;
  type: string;
  effective_from: string;
  effective_to?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  academic_years?: { name: string };
  terms?: { name: string } | null;
  _count?: { timetable_entries: number };
}

export interface TimetableEntry {
  id: string;
  tenant_id: string;
  timetable_id: string;
  class_section_id: string;
  subject_id: string;
  teacher_id?: string | null;
  day_of_week: string;
  period_number: number;
  start_time: string;
  end_time: string;
  room?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
  class_sections?: { name: string };
  subjects?: { name: string; code?: string };
  staff?: { id: string; profiles?: { full_name: string } };
}

export interface TimetableSlot {
  id: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room?: string;
  class_id?: string;
  subject_id?: string;
  staff_id?: string;
  classes?: { name: string };
  subjects?: { name: string };
  staff?: { profiles?: { full_name?: string } };
}

export interface TimetableStats {
  totalTimetables: number;
  hasActive: boolean;
  activeTimetableName: string | null;
  totalEntries: number;
}

// ============================================================================
// TYPES - SCHEDULING SUPPORT
// ============================================================================

export interface ScheduleClass {
  id: string;
  name: string;
  grade_level_id?: string;
  grade_levels?: { name: string };
}

export interface ScheduleSubject {
  id: string;
  name: string;
  code?: string;
}

export interface ScheduleTeacher {
  id: string;
  user_id: string;
  profiles?: { full_name: string };
}

export interface ScheduleRoom {
  id: string;
  name: string;
  capacity?: number;
  building?: string;
}

// ============================================================================
// TYPES - TRANSPORT
// ============================================================================

export interface TransportRoute {
  id: string;
  name: string;
  description?: string;
  distance_km?: number;
  estimated_time_minutes?: number;
  is_active: boolean;
}

export interface TransportVehicle {
  id: string;
  registration_number: string;
  type?: string;
  capacity?: number;
  status?: string;
  driver_id?: string;
}

export interface TransportAssignment {
  id: string;
  student_id: string;
  route_id: string;
  pickup_point?: string;
  dropoff_point?: string;
  students?: { profiles?: { full_name?: string } };
  transport_routes?: { name: string };
}

// ============================================================================
// TIMETABLES
// ============================================================================

type CreateTimetableInput = Omit<
  Timetable,
  'id' | 'tenant_id' | 'created_at' | 'updated_at' | 'academic_years' | 'terms' | '_count'
>;

/**
 * Fetch all timetables.
 */
export async function fetchTimetables(
  academicYearId?: string,
  isActive?: boolean
): Promise<Timetable[]> {
  const { data } = await backendApi.get<Timetable[]>('/timetables', {
    params: { academicYearId, isActive },
  });
  return data;
}

/**
 * Fetch active timetable.
 */
export async function fetchActiveTimetable(): Promise<Timetable | null> {
  const { data } = await backendApi.get<Timetable | null>('/timetables/active');
  return data;
}

/**
 * Fetch timetable by ID.
 */
export async function fetchTimetableById(id: string): Promise<Timetable> {
  const { data } = await backendApi.get<Timetable>(`/timetables/${id}`);
  return data;
}

/**
 * Create a timetable.
 */
export async function createTimetable(
  input: CreateTimetableInput
): Promise<Timetable> {
  const { data } = await backendApi.post<Timetable>('/timetables', input);
  return data;
}

/**
 * Update a timetable.
 */
export async function updateTimetable(
  id: string,
  input: Partial<CreateTimetableInput>
): Promise<Timetable> {
  const { data } = await backendApi.patch<Timetable>(`/timetables/${id}`, input);
  return data;
}

/**
 * Activate a timetable (deactivates others).
 */
export async function activateTimetable(id: string): Promise<Timetable> {
  const { data } = await backendApi.post<Timetable>(`/timetables/${id}/activate`);
  return data;
}

/**
 * Get timetable stats.
 */
export async function getTimetableStats(): Promise<TimetableStats> {
  const { data } = await backendApi.get<TimetableStats>('/timetables/stats');
  return data;
}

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
  dayOfWeek?: string
): Promise<TimetableEntry[]> {
  const { data } = await backendApi.get<TimetableEntry[]>('/timetables/entries', {
    params: { timetableId, classSectionId, teacherId, dayOfWeek },
  });
  return data;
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

/**
 * Fetch classes for scheduling dropdown.
 */
export async function fetchScheduleClasses(): Promise<ScheduleClass[]> {
  const { data } = await backendApi.get<ScheduleClass[]>('/classes');
  return data;
}

/**
 * Alias with tenant (old naming).
 */
export async function fetchScheduleCreatorClasses(): Promise<ScheduleClass[]> {
  return fetchScheduleClasses();
}

/**
 * Fetch subjects for scheduling dropdown.
 */
export async function fetchScheduleSubjects(): Promise<ScheduleSubject[]> {
  const { data } = await backendApi.get<ScheduleSubject[]>('/academic/subjects');
  return data;
}

/**
 * Alias with tenant (old naming).
 */
export async function fetchScheduleCreatorSubjects(): Promise<ScheduleSubject[]> {
  return fetchScheduleSubjects();
}

/**
 * Fetch teachers for scheduling dropdown.
 */
export async function fetchScheduleTeachers(): Promise<ScheduleTeacher[]> {
  const { data } = await backendApi.get<ScheduleTeacher[]>('/staff', {
    params: { role: 'teacher' },
  });
  return data;
}

/**
 * Alias with tenant (old naming).
 */
export async function fetchScheduleCreatorTeachers(): Promise<ScheduleTeacher[]> {
  return fetchScheduleTeachers();
}

/**
 * Fetch rooms for scheduling dropdown.
 */
export async function fetchScheduleRooms(): Promise<ScheduleRoom[]> {
  const { data } = await backendApi.get<ScheduleRoom[]>('/boarding/rooms');
  return data;
}

// ============================================================================
// TRANSPORT
// ============================================================================

/**
 * Fetch transport routes.
 */
export async function fetchTransportRoutes(): Promise<TransportRoute[]> {
  const { data } = await backendApi.get<TransportRoute[]>('/transport/routes');
  return data;
}

/**
 * Create a transport route.
 */
export async function createTransportRoute(
  input: Omit<TransportRoute, 'id'>
): Promise<TransportRoute> {
  const { data } = await backendApi.post<TransportRoute>(
    '/transport/routes',
    input
  );
  return data;
}

/**
 * Update a transport route.
 */
export async function updateTransportRoute(
  id: string,
  input: Partial<TransportRoute>
): Promise<TransportRoute> {
  const { data } = await backendApi.patch<TransportRoute>(
    `/transport/routes/${id}`,
    input
  );
  return data;
}

/**
 * Fetch transport vehicles.
 */
export async function fetchTransportVehicles(): Promise<TransportVehicle[]> {
  const { data } = await backendApi.get<TransportVehicle[]>(
    '/transport/vehicles'
  );
  return data;
}

/**
 * Fetch transport assignments.
 */
export async function fetchTransportAssignments(): Promise<TransportAssignment[]> {
  const { data } = await backendApi.get<TransportAssignment[]>(
    '/transport/assignments'
  );
  return data;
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
  class_id?: string;
  subject_id?: string;
  teacher_id?: string | null;
  day_of_week: string;
  period_number: number;
  start_time: string;
  end_time: string;
  room?: string | null;
  classes?: { name?: string | null } | null;
  subjects?: { code?: string | null; name?: string | null } | null;
  staff?: { id?: string; profiles?: { full_name?: string | null } | null } | null;
}

export async function fetchScheduleCreatorEntries(timetableId: string): Promise<ScheduleCreatorEntry[]> {
  const { data } = await backendApi.get<ScheduleCreatorEntry[]>('/timetables/entries', {
    params: { timetableId },
  });
  return data;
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
  const { data } = await backendApi.post<ScheduleCreatorEntry>('/timetables/entries', input);
  return data;
}

// ============================================================================
// ADVANCED SCHEDULING (direct DB replacement helpers)
// ============================================================================

export async function fetchAllTimetableEntries(): Promise<ScheduleCreatorEntry[]> {
  const { data } = await backendApi.get<ScheduleCreatorEntry[]>('/timetables/entries/all');
  return data;
}
