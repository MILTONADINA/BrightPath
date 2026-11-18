/**
 * Scheduling API - Timetables & Entries
 */

import { backendApi } from '../backendApi';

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
  class_id?: string | null;
  grade_level_id?: string;
  academic_year_id?: string | null;
  classes?: { name: string } | null;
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
  /** staff.staff_number (GET /staff rows). */
  staff_number?: string;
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
