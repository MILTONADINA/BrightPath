/**
 * Transport API - Vehicles, Trips, Fuel Logs & Officer Stats
 */

import { backendApi } from '../backendApi';
import type { Vehicle, TransportTrip, FuelLog, TransportOfficerStats } from './routes';

/**
 * Backend coverage note (honest-degradation flags):
 *
 * The transport backend (`@Controller('transport')`) implements vehicles,
 * routes, route-stops, drivers and student-assignments only. There are NO
 * controllers — and no Prisma models (`transport_trips`, `fuel_logs`) — for
 * trips, fuel logs, or the officer-stats aggregate. The portal previously
 * called those non-existent routes unconditionally, so every read returned a
 * 404 (empty/zero with an error toast) and every write (Schedule Trip / record
 * Fuel Log / Start-Complete trip) always 404'd while still presenting as a
 * functional control.
 *
 * Until those routes ship we degrade honestly (mirrors maintenance.ts /
 * security.ts):
 *   - the unbuilt GETs swallow the 404 and return an empty result so the
 *     dashboard renders its empty states instead of throwing a toast on load;
 *   - writes are gated behind TRANSPORT_TRIPS_AVAILABLE / TRANSPORT_FUEL_AVAILABLE
 *     so the UI can disable those controls (disabled + "coming soon" tooltip)
 *     rather than offering an action that always fails.
 *
 * Re-enabling once the backend lands is a one-line flag flip per surface — the
 * call signatures below already match the intended routes/DTOs.
 */
export const TRANSPORT_TRIPS_AVAILABLE = false;
export const TRANSPORT_FUEL_AVAILABLE = false;

const EMPTY_OFFICER_STATS: TransportOfficerStats = {
  totalVehicles: 0,
  activeRoutes: 0,
  todayTrips: 0,
  needsService: 0,
};

/** GET that degrades to a fallback when the backend route is not yet built (404/unreachable). */
async function safeGet<T>(url: string, fallback: T, config?: object): Promise<T> {
  try {
    const { data } = config
      ? await backendApi.get<T>(url, config)
      : await backendApi.get<T>(url);
    return data ?? fallback;
  } catch {
    return fallback;
  }
}

// ============================================
// Vehicle Functions
// ============================================

export async function fetchVehicles(_tenantId?: string): Promise<Vehicle[]> { const { data } = await backendApi.get<Vehicle[]>('/transport/vehicles'); return data; }
export async function fetchVehicle(vehicleId: string): Promise<Vehicle> { const { data } = await backendApi.get<Vehicle>(`/transport/vehicles/${vehicleId}`); return data; }
export async function createVehicle(_tenantId: string, input: Omit<Vehicle, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>): Promise<Vehicle> { const { data } = await backendApi.post<Vehicle>('/transport/vehicles', input); return data; }
export async function updateVehicle(vehicleId: string, updates: Partial<Vehicle>): Promise<Vehicle> { const { data } = await backendApi.patch<Vehicle>(`/transport/vehicles/${vehicleId}`, updates); return data; }
export async function fetchVehiclesDueService(_tenantId?: string): Promise<Vehicle[]> { const { data } = await backendApi.get<Vehicle[]>('/transport/vehicles', { params: { serviceDue: 'true' } }); return data; }

// ============================================
// Transport Trip Functions
// ============================================

// NOTE: /transport/trips* are not yet implemented on the backend — degrade to [] (see flags above).
export async function fetchTransportTrips(_tenantId?: string, limit: number = 20): Promise<TransportTrip[]> { return safeGet<TransportTrip[]>('/transport/trips', [], { params: { limit: String(limit) } }); }
export async function fetchTodayTrips(_tenantId?: string): Promise<TransportTrip[]> { return safeGet<TransportTrip[]>('/transport/trips/today', []); }
export async function createTransportTrip(_tenantId: string, input: Omit<TransportTrip, 'id' | 'tenant_id' | 'created_at' | 'updated_at' | 'vehicle' | 'route'>): Promise<TransportTrip> { const { data } = await backendApi.post<TransportTrip>('/transport/trips', input); return data; }
export async function updateTransportTrip(tripId: string, updates: Partial<TransportTrip>): Promise<TransportTrip> { const { data } = await backendApi.patch<TransportTrip>(`/transport/trips/${tripId}`, updates); return data; }
export async function updateTripStatus(tripId: string, status: TransportTrip['status']): Promise<TransportTrip> { return updateTransportTrip(tripId, { status }); }

// ============================================
// Fuel Log Functions
// ============================================

// NOTE: /transport/fuel-logs is not yet implemented on the backend — degrade to [] (see flags above).
export async function fetchFuelLogs(_tenantId?: string, limit: number = 15): Promise<FuelLog[]> { return safeGet<FuelLog[]>('/transport/fuel-logs', [], { params: { limit: String(limit) } }); }
export async function createFuelLog(_tenantId: string, input: Omit<FuelLog, 'id' | 'tenant_id' | 'created_at' | 'vehicle'>): Promise<FuelLog> { const { data } = await backendApi.post<FuelLog>('/transport/fuel-logs', input); return data; }

// ============================================
// Transport Officer Dashboard Stats
// ============================================

// NOTE: /transport/officer-stats is not yet implemented on the backend — degrade to zeros (see flags above).
export async function fetchTransportOfficerStats(_tenantId?: string): Promise<TransportOfficerStats> { return safeGet<TransportOfficerStats>('/transport/officer-stats', EMPTY_OFFICER_STATS); }
