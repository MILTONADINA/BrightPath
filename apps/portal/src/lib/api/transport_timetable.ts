/**
 * Transport & Timetable API Service
 *
 * Handles transport routes and timetabling.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { toExactMoneyString } from '@/lib/exact-money';
import { fetchAllTransportRouteRows } from './transport-route-pages';
import { fetchAllTransportAssignmentRows } from './transport-assignment-pages';

export interface TransportRoute {
  id: string;
  tenant_id: string;
  organization_id: string;
  route_name: string;
  route_code?: string | null;
  description?: string | null;
  vehicle_registration?: string | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  capacity?: number | null;
  /**
   * INV-MONEY-002: `@db.Decimal(10,2)` — a STRING both ways. Prisma serialises
   * it out as a string and CreateRouteDto/UpdateRouteDto (`@IsExactMoney`)
   * reject a JSON number on the way in.
   */
  monthly_fee?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RouteStop {
  id: string;
  route_id: string;
  stop_name: string;
  stop_order: number;
  pickup_time?: string | null;
  dropoff_time?: string | null;
  location_description?: string | null;
  created_at: string;
}

export interface TransportAssignment {
  id: string;
  tenant_id: string;
  student_id: string;
  route_id: string;
  stop_id?: string | null;
  academic_year_id: string;
  start_date: string;
  end_date?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Timetable {
  id: string;
  tenant_id: string;
  organization_id: string;
  academic_year_id: string;
  term_id?: string | null;
  name: string;
  type: 'weekly' | 'daily' | 'exam';
  effective_from: string;
  effective_to?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface TimetableEntry {
  id: string;
  tenant_id: string;
  timetable_id: string;
  class_id: string;
  subject_id: string;
  teacher_id?: string | null;
  day_of_week: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
  period_number: number;
  start_time: string;
  end_time: string;
  room?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Create transport route
 */
export async function createTransportRoute(
  input: Omit<TransportRoute, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<TransportRoute> {
  // monthly_fee must leave as an exact decimal string (@IsExactMoney).
  const body = input.monthly_fee === undefined || input.monthly_fee === null
    ? input
    : { ...input, monthly_fee: toExactMoneyString(input.monthly_fee, 'monthly_fee') };
  const { data } = await backendApi.post<TransportRoute>('/transport/routes', body);
  return data;
}

/**
 * Fetch transport routes
 */
export async function fetchTransportRoutes(
  organizationId?: string
): Promise<TransportRoute[]> {
  return fetchAllTransportRouteRows<TransportRoute>({ organizationId });
}

/**
 * Add route stops
 */
export async function addRouteStops(
  routeId: string,
  stops: Omit<RouteStop, 'id' | 'route_id' | 'created_at'>[]
): Promise<RouteStop[]> {
  const { data } = await backendApi.post<RouteStop[]>(
    `/transport/routes/${routeId}/stops`,
    stops
  );
  return data;
}

/**
 * Assign student to route
 */
export async function assignStudentToRoute(
  input: Omit<TransportAssignment, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<TransportAssignment> {
  const { data } = await backendApi.post<TransportAssignment>('/transport/assignments', input);
  return data;
}

/**
 * Fetch route assignments
 */
export async function fetchRouteAssignments(routeId: string) {
  return fetchAllTransportAssignmentRows<Record<string, unknown>>({ routeId });
}

/**
 * Create timetable
 */
export async function createTimetable(
  input: Omit<Timetable, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<Timetable> {
  const { data } = await backendApi.post<Timetable>('/timetables', input);
  return data;
}

/**
 * Add timetable entries
 */
export async function addTimetableEntries(
  timetableId: string,
  entries: Omit<TimetableEntry, 'id' | 'tenant_id' | 'timetable_id' | 'created_at' | 'updated_at'>[]
): Promise<TimetableEntry[]> {
  const { data } = await backendApi.post<TimetableEntry[]>(
    '/timetables/entries/bulk',
    entries.map((entry) => ({ ...entry, timetable_id: timetableId }))
  );
  return data;
}

/**
 * Fetch timetable for a class
 */
export async function fetchClassTimetable(classId: string) {
  const { data } = await backendApi.get(`/timetables/class/${classId}/schedule`);
  return data;
}
