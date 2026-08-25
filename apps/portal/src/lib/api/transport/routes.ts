/**
 * Transport API - Types, Routes, Stops & Student Assignments
 */

import { backendApi } from '../backendApi';
import { toExactMoneyString } from '@/lib/exact-money';
import { mapRouteRow, mapRouteRows } from './route-row-mapper';
import type { RawRouteWireRow, RouteRow } from './route-row-mapper';
import { fetchAllTransportRouteRows } from '../transport-route-pages';

// ============================================
// Types
// ============================================

export interface TransportRoute {
  id: string; tenant_id: string; organization_id: string; route_name: string;
  route_code?: string | null; description?: string | null; vehicle_registration?: string | null;
  driver_name?: string | null; driver_phone?: string | null; capacity?: number | null;
  // INV-MONEY-002: transport_routes.monthly_fee is @db.Decimal(10,2). It leaves
  // Prisma as a JSON string and CreateRouteDto/UpdateRouteDto now reject a JSON
  // number outright (@IsExactMoney), so the wire type is a string BOTH ways.
  monthly_fee?: string | null; is_active: boolean; created_at: string; updated_at: string;
  stops?: RouteStop[];
}

export interface RouteStop {
  id: string; tenant_id?: string | null; route_id: string; stop_name: string;
  location_description?: string | null; pickup_time?: string | null; dropoff_time?: string | null;
  stop_order: number; created_at: string;
}

export interface StudentTransport {
  id: string; tenant_id?: string | null; student_id: string; route_id: string;
  pickup_stop_id?: string | null; dropoff_stop_id?: string | null;
  uses_morning?: boolean; uses_afternoon?: boolean; start_date: string;
  end_date?: string | null; is_active?: boolean | null; created_at?: string | null; updated_at?: string | null;
}

export interface CreateRouteInput { route_name: string; route_code?: string; description?: string; vehicle_registration?: string; driver_name?: string; driver_phone?: string; capacity?: number; monthly_fee?: string; organization_id: string; }
export interface CreateStopInput { route_id: string; stop_name: string; location_description?: string; pickup_time?: string; dropoff_time?: string; stop_order: number; }

export interface Vehicle {
  id: string; tenant_id: string; registration_number: string; type: 'bus' | 'van' | 'car' | 'minibus';
  make?: string | null; model?: string | null; year?: number | null; capacity: number;
  status: 'available' | 'in_use' | 'maintenance' | 'retired'; current_mileage?: number | null;
  last_service_date?: string | null; next_service_date?: string | null; service_due?: boolean | null;
  insurance_expiry?: string | null; license_expiry?: string | null; color?: string | null;
  notes?: string | null; created_at: string; updated_at: string;
}

export interface TransportTrip {
  id: string; tenant_id: string; vehicle_id: string; route_id?: string | null; driver_id?: string | null;
  trip_date: string; departure_time?: string | null; arrival_time?: string | null; purpose?: string | null;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled'; passengers?: number | null;
  notes?: string | null; created_at: string; updated_at: string; vehicle?: Vehicle; route?: TransportRoute;
}

export interface FuelLog {
  id: string; tenant_id: string; vehicle_id: string; date: string; liters: number; cost: string;
  odometer_reading?: number | null; fuel_type?: string | null; station?: string | null;
  receipt_number?: string | null; recorded_by?: string | null; notes?: string | null;
  created_at: string; vehicle?: Vehicle;
}

// `currency` is the tenant's own ISO code (tenants.currency, VARCHAR(3) DEFAULT
// 'KES' per ROW) — GET /transport/stats returns it alongside monthlyRevenue so the
// tiles stop hardcoding "KES". totalStops/totalStudents/monthlyRevenue were
// declared here long before the endpoint sent them; it does now (transport-stats.helper.ts).
export interface TransportStats { totalRoutes: number; totalStops: number; totalCapacity: number; totalPassengers: number; totalStudents: number; utilizationRate: number; monthlyRevenue: number; currency: string; }
export interface TransportOfficerStats { totalVehicles: number; activeRoutes: number; todayTrips: number; needsService: number; }

// ============================================
// Transport Route Functions
// ============================================

// Both route reads go through mapRouteRow(s): TransportRoutesService includes the
// stops relation under its Prisma name `route_stops`, not the `stops` this
// interface declares — see route-row-mapper.ts for the duplicate-stops symptom.
export async function fetchTransportRoutes(_tenantId?: string): Promise<RouteRow[]> {
  return mapRouteRows(await fetchAllTransportRouteRows<RawRouteWireRow>());
}
export async function fetchTransportRoute(routeId: string): Promise<RouteRow> { const { data } = await backendApi.get<RawRouteWireRow>(`/transport/routes/${routeId}`); return mapRouteRow(data); }
/**
 * Build a CreateRouteDto-only body. The form carries legacy `vehicle_number` /
 * `fee_amount` keys that the DTO does not whitelist (forbidNonWhitelisted would
 * 400) — map them onto the real `vehicle_registration` / `monthly_fee` fields
 * and drop the originals. organization_id is server-derived from the caller's
 * tenant, so it is optional and only forwarded when explicitly provided.
 *
 * INV-MONEY-002: `monthly_fee` leaves as an exact decimal STRING. Both writers
 * funnel through here and through updateTransportRoute, so this is the single
 * place the @IsExactMoney contract has to hold — a caller still holding a
 * number (the legacy `fee_amount` key) is converted losslessly or refused.
 */
export async function createTransportRoute(
  input: CreateRouteInput & { vehicle_number?: string; fee_amount?: string },
  _tenantId?: string
): Promise<TransportRoute> {
  const { vehicle_number, fee_amount, vehicle_registration, monthly_fee, ...rest } = input;
  const registration = vehicle_registration ?? vehicle_number;
  const fee = monthly_fee ?? fee_amount;
  const payload: CreateRouteInput = {
    ...rest,
    ...(registration ? { vehicle_registration: registration } : {}),
    ...(fee === undefined || fee === null || fee === ''
      ? {}
      : { monthly_fee: toExactMoneyString(fee, 'monthly_fee') }),
  };
  const { data } = await backendApi.post<TransportRoute>('/transport/routes', payload);
  return data;
}
export async function updateTransportRoute(id: string, updates: Partial<TransportRoute>): Promise<TransportRoute> {
  const body = updates.monthly_fee === undefined || updates.monthly_fee === null
    ? updates
    : { ...updates, monthly_fee: toExactMoneyString(updates.monthly_fee, 'monthly_fee') };
  const { data } = await backendApi.patch<TransportRoute>(`/transport/routes/${id}`, body);
  return data;
}
export async function deleteTransportRoute(routeId: string): Promise<void> { await backendApi.delete(`/transport/routes/${routeId}`); }

// ============================================
// Route Stop Functions
// ============================================

export async function createRouteStop(input: CreateStopInput, _tenantId?: string): Promise<RouteStop> {
  // Backend exposes the nested route POST /transport/routes/:routeId/stops (CreateRouteStopDto).
  // routeId is a PATH param; the body carries only the stop fields the DTO declares.
  const { route_id, ...stop } = input;
  const { data } = await backendApi.post<RouteStop>(`/transport/routes/${route_id}/stops`, stop);
  return data;
}
export async function updateRouteStop(id: string, updates: Partial<RouteStop>): Promise<RouteStop> { const { data } = await backendApi.patch<RouteStop>(`/transport/stops/${id}`, updates); return data; }
export async function deleteRouteStop(stopId: string): Promise<void> { await backendApi.delete(`/transport/stops/${stopId}`); }

// ============================================
// Student Transport Functions
// ============================================

// The real backend exposes a single flat assignments route, GET
// /transport/assignments (with optional ?routeId= / ?studentId= filters). The
// nested /transport/routes/:routeId/* and /transport/students/:id/* paths are
// NOT registered, so these calls were 404 dead-ends (R23-01). The joined student
// arrives under `students` and the joined route under `transport_routes`.
export async function fetchRouteStudents(routeId: string): Promise<StudentTransport[]> { const { data } = await backendApi.get<StudentTransport[]>('/transport/assignments', { params: { routeId } }); return data; }
export async function fetchStudentTransport(studentId: string): Promise<(StudentTransport & { route?: TransportRoute }) | null> {
  const { data } = await backendApi.get<Array<StudentTransport & { transport_routes?: TransportRoute }>>('/transport/assignments', { params: { studentId } });
  const assignment = data?.[0];
  return assignment ? { ...assignment, route: assignment.transport_routes } : null;
}
export async function assignStudentToRoute(input: { student_id: string; route_id: string; pickup_stop_id?: string; dropoff_stop_id?: string; uses_morning?: boolean; uses_afternoon?: boolean; start_date?: string }, _tenantId?: string): Promise<StudentTransport> {
  // Backend POST /transport/assignments binds AssignStudentDto, which declares
  // ONLY camelCase fields (studentId!, routeId!, optional stopId/pickupTime/
  // dropoffTime). The global ValidationPipe (whitelist + forbidNonWhitelisted)
  // 400s on the raw snake_case body, so remap to the DTO contract and drop
  // undeclared keys (uses_morning/uses_afternoon/dropoff_stop_id/start_date are
  // not persisted by the DTO). Mirrors createTransportRoute/createRouteStop.
  const payload: { studentId: string; routeId: string; stopId?: string } = {
    studentId: input.student_id,
    routeId: input.route_id,
    ...(input.pickup_stop_id ? { stopId: input.pickup_stop_id } : {}),
  };
  const { data } = await backendApi.post<StudentTransport>('/transport/assignments', payload);
  return data;
}
export async function removeStudentFromRoute(id: string): Promise<void> { await backendApi.delete(`/transport/assignments/${id}`); }
export async function fetchRouteAssignments(routeId: string): Promise<{ id: string; student_id: string; route_id: string; student?: { first_name?: string; last_name?: string; admission_number?: string } }[]> {
  // GET /transport/assignments?routeId= is the real route; the dialog reads
  // `assignment.student`, but the backend includes the row under `students`.
  const { data } = await backendApi.get<Array<{ id: string; student_id: string; route_id: string; students?: { first_name?: string; last_name?: string; admission_number?: string } }>>('/transport/assignments', { params: { routeId } });
  return (data || []).map(({ students, ...rest }) => ({ ...rest, student: students }));
}
export async function fetchTransportStats(_tenantId?: string): Promise<TransportStats> { const { data } = await backendApi.get<TransportStats>('/transport/stats'); return data; }
