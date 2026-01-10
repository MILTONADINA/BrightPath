/**
 * Transport API Service
 *
 * Handles transport routes, stops, vehicles, and student assignments.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types - Matching actual database schema
// ============================================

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
  monthly_fee?: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  stops?: RouteStop[];
}

export interface RouteStop {
  id: string;
  tenant_id?: string | null;
  route_id: string;
  stop_name: string;
  location_description?: string | null;
  pickup_time?: string | null;
  dropoff_time?: string | null;
  stop_order: number;
  created_at: string;
}

export interface StudentTransport {
  id: string;
  tenant_id?: string | null;
  student_id: string;
  route_id: string;
  pickup_stop_id?: string | null;
  dropoff_stop_id?: string | null;
  uses_morning?: boolean;
  uses_afternoon?: boolean;
  start_date: string;
  end_date?: string | null;
  is_active?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface CreateRouteInput {
  route_name: string;
  route_code?: string;
  description?: string;
  vehicle_registration?: string;
  driver_name?: string;
  driver_phone?: string;
  capacity?: number;
  monthly_fee?: number;
  organization_id: string;
}

export interface CreateStopInput {
  route_id: string;
  stop_name: string;
  location_description?: string;
  pickup_time?: string;
  dropoff_time?: string;
  stop_order: number;
}

export interface Vehicle {
  id: string;
  tenant_id: string;
  registration_number: string;
  type: 'bus' | 'van' | 'car' | 'minibus';
  make?: string | null;
  model?: string | null;
  year?: number | null;
  capacity: number;
  status: 'available' | 'in_use' | 'maintenance' | 'retired';
  current_mileage?: number | null;
  last_service_date?: string | null;
  next_service_date?: string | null;
  service_due?: boolean | null;
  insurance_expiry?: string | null;
  license_expiry?: string | null;
  color?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TransportTrip {
  id: string;
  tenant_id: string;
  vehicle_id: string;
  route_id?: string | null;
  driver_id?: string | null;
  trip_date: string;
  departure_time?: string | null;
  arrival_time?: string | null;
  purpose?: string | null;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  passengers?: number | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
  vehicle?: Vehicle;
  route?: TransportRoute;
}

export interface FuelLog {
  id: string;
  tenant_id: string;
  vehicle_id: string;
  date: string;
  liters: number;
  cost: number;
  odometer_reading?: number | null;
  fuel_type?: string | null;
  station?: string | null;
  receipt_number?: string | null;
  recorded_by?: string | null;
  notes?: string | null;
  created_at: string;
  vehicle?: Vehicle;
}

export interface TransportStats {
  totalRoutes: number;
  totalStops: number;
  totalCapacity: number;
  totalPassengers: number;
  totalStudents: number;
  utilizationRate: number;
  monthlyRevenue: number;
}

export interface TransportOfficerStats {
  totalVehicles: number;
  activeRoutes: number;
  todayTrips: number;
  needsService: number;
}

// ============================================
// Transport Route Functions
// ============================================

export async function fetchTransportRoutes(_tenantId?: string): Promise<TransportRoute[]> {
  const { data } = await backendApi.get<TransportRoute[]>('/transport/routes');
  return data;
}

export async function fetchTransportRoute(routeId: string): Promise<TransportRoute> {
  const { data } = await backendApi.get<TransportRoute>(`/transport/routes/${routeId}`);
  return data;
}

export async function createTransportRoute(
  input: CreateRouteInput,
  _tenantId?: string
): Promise<TransportRoute> {
  const { data } = await backendApi.post<TransportRoute>('/transport/routes', input);
  return data;
}

export async function updateTransportRoute(
  id: string,
  updates: Partial<TransportRoute>
): Promise<TransportRoute> {
  const { data } = await backendApi.patch<TransportRoute>(`/transport/routes/${id}`, updates);
  return data;
}

export async function deleteTransportRoute(routeId: string): Promise<void> {
  await backendApi.delete(`/transport/routes/${routeId}`);
}

// ============================================
// Route Stop Functions
// ============================================

export async function createRouteStop(
  input: CreateStopInput,
  _tenantId?: string
): Promise<RouteStop> {
  const { data } = await backendApi.post<RouteStop>('/transport/stops', input);
  return data;
}

export async function updateRouteStop(
  id: string,
  updates: Partial<RouteStop>
): Promise<RouteStop> {
  const { data } = await backendApi.patch<RouteStop>(`/transport/stops/${id}`, updates);
  return data;
}

export async function deleteRouteStop(stopId: string): Promise<void> {
  await backendApi.delete(`/transport/stops/${stopId}`);
}

// ============================================
// Student Transport Functions
// ============================================

export async function fetchRouteStudents(routeId: string): Promise<StudentTransport[]> {
  const { data } = await backendApi.get<StudentTransport[]>(
    `/transport/routes/${routeId}/students`
  );
  return data;
}

export async function fetchStudentTransport(
  studentId: string
): Promise<(StudentTransport & { route?: TransportRoute }) | null> {
  const { data } = await backendApi.get<(StudentTransport & { route?: TransportRoute }) | null>(
    `/transport/students/${studentId}/assignment`
  );
  return data;
}

export async function assignStudentToRoute(
  input: {
    student_id: string;
    route_id: string;
    pickup_stop_id?: string;
    dropoff_stop_id?: string;
    uses_morning?: boolean;
    uses_afternoon?: boolean;
    start_date?: string;
  },
  _tenantId?: string
): Promise<StudentTransport> {
  const { data } = await backendApi.post<StudentTransport>('/transport/assignments', input);
  return data;
}

export async function removeStudentFromRoute(id: string): Promise<void> {
  await backendApi.delete(`/transport/assignments/${id}`);
}

export async function fetchRouteAssignments(
  routeId: string
): Promise<{ id: string; student_id: string; route_id: string }[]> {
  const { data } = await backendApi.get<{ id: string; student_id: string; route_id: string }[]>(
    `/transport/routes/${routeId}/assignments`
  );
  return data;
}

// ============================================
// Transport Stats
// ============================================

export async function fetchTransportStats(_tenantId?: string): Promise<TransportStats> {
  const { data } = await backendApi.get<TransportStats>('/transport/stats');
  return data;
}

// ============================================
// Vehicle Functions
// ============================================

export async function fetchVehicles(_tenantId?: string): Promise<Vehicle[]> {
  const { data } = await backendApi.get<Vehicle[]>('/transport/vehicles');
  return data;
}

export async function fetchVehicle(vehicleId: string): Promise<Vehicle> {
  const { data } = await backendApi.get<Vehicle>(`/transport/vehicles/${vehicleId}`);
  return data;
}

export async function createVehicle(
  _tenantId: string,
  input: Omit<Vehicle, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<Vehicle> {
  const { data } = await backendApi.post<Vehicle>('/transport/vehicles', input);
  return data;
}

export async function updateVehicle(
  vehicleId: string,
  updates: Partial<Vehicle>
): Promise<Vehicle> {
  const { data } = await backendApi.patch<Vehicle>(`/transport/vehicles/${vehicleId}`, updates);
  return data;
}

export async function fetchVehiclesDueService(_tenantId?: string): Promise<Vehicle[]> {
  const { data } = await backendApi.get<Vehicle[]>('/transport/vehicles', {
    params: { serviceDue: 'true' },
  });
  return data;
}

// ============================================
// Transport Trip Functions
// ============================================

export async function fetchTransportTrips(
  _tenantId?: string,
  limit: number = 20
): Promise<TransportTrip[]> {
  const { data } = await backendApi.get<TransportTrip[]>('/transport/trips', {
    params: { limit: String(limit) },
  });
  return data;
}

export async function fetchTodayTrips(_tenantId?: string): Promise<TransportTrip[]> {
  const { data } = await backendApi.get<TransportTrip[]>('/transport/trips/today');
  return data;
}

export async function createTransportTrip(
  _tenantId: string,
  input: Omit<TransportTrip, 'id' | 'tenant_id' | 'created_at' | 'updated_at' | 'vehicle' | 'route'>
): Promise<TransportTrip> {
  const { data } = await backendApi.post<TransportTrip>('/transport/trips', input);
  return data;
}

export async function updateTransportTrip(
  tripId: string,
  updates: Partial<TransportTrip>
): Promise<TransportTrip> {
  const { data } = await backendApi.patch<TransportTrip>(`/transport/trips/${tripId}`, updates);
  return data;
}

export async function updateTripStatus(
  tripId: string,
  status: TransportTrip['status']
): Promise<TransportTrip> {
  return updateTransportTrip(tripId, { status });
}

// ============================================
// Fuel Log Functions
// ============================================

export async function fetchFuelLogs(
  _tenantId?: string,
  limit: number = 15
): Promise<FuelLog[]> {
  const { data } = await backendApi.get<FuelLog[]>('/transport/fuel-logs', {
    params: { limit: String(limit) },
  });
  return data;
}

export async function createFuelLog(
  _tenantId: string,
  input: Omit<FuelLog, 'id' | 'tenant_id' | 'created_at' | 'vehicle'>
): Promise<FuelLog> {
  const { data } = await backendApi.post<FuelLog>('/transport/fuel-logs', input);
  return data;
}

// ============================================
// Transport Officer Dashboard Stats
// ============================================

export async function fetchTransportOfficerStats(
  _tenantId?: string
): Promise<TransportOfficerStats> {
  const { data } = await backendApi.get<TransportOfficerStats>('/transport/officer-stats');
  return data;
}
