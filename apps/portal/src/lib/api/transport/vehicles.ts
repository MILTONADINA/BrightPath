/**
 * Transport API - Vehicles, Trips, Fuel Logs & Officer Stats
 */

import { backendApi } from '../backendApi';
import type { TransportTrip, FuelLog, TransportOfficerStats } from './routes';
import {
  mapVehicleRow,
  mapVehicleRows,
  toVehicleWritePayload,
} from './vehicle-row-mapper';
import type {
  RawVehicleWireRow,
  VehicleRow,
  VehicleWriteInput,
} from './vehicle-row-mapper';

/**
 * Backend coverage note (honest-degradation flags):
 *
 * The transport backend (`@Controller('transport')`) now implements trips
 * (`transport/trips`, `transport/trips/today`), fuel logs
 * (`transport/fuel-logs`) and the officer-stats aggregate, backed by the
 * transport_trips + fuel_logs tables — in addition to vehicles, routes,
 * route-stops, drivers and student-assignments.
 *
 * Reads still degrade honestly (mirrors maintenance.ts / security.ts): the GETs
 * swallow a 404/unreachable response (e.g. before the migration is applied) and
 * return an empty result so the dashboard renders its empty states instead of
 * throwing a toast on load. Writes are enabled via TRANSPORT_TRIPS_AVAILABLE /
 * TRANSPORT_FUEL_AVAILABLE now that the routes ship.
 */
export const TRANSPORT_TRIPS_AVAILABLE = true;
export const TRANSPORT_FUEL_AVAILABLE = true;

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

// Every vehicle read goes through mapVehicleRow(s): the backend returns raw
// transport_vehicles rows (vehicle_registration / vehicle_type /
// next_service_due), which are NOT the names the portal's `Vehicle` interface
// declares. See vehicle-row-mapper.ts for the symptoms this caused.
export async function fetchVehicles(_tenantId?: string): Promise<VehicleRow[]> { const { data } = await backendApi.get<RawVehicleWireRow[]>('/transport/vehicles'); return mapVehicleRows(data); }
export async function fetchVehicle(vehicleId: string): Promise<VehicleRow> { const { data } = await backendApi.get<RawVehicleWireRow>(`/transport/vehicles/${vehicleId}`); return mapVehicleRow(data); }
export async function createVehicle(_tenantId: string, input: VehicleWriteInput): Promise<VehicleRow> { const { data } = await backendApi.post<RawVehicleWireRow>('/transport/vehicles', toVehicleWritePayload(input, 'create')); return mapVehicleRow(data); }
export async function updateVehicle(vehicleId: string, updates: VehicleWriteInput): Promise<VehicleRow> { const { data } = await backendApi.patch<RawVehicleWireRow>(`/transport/vehicles/${vehicleId}`, toVehicleWritePayload(updates, 'update')); return mapVehicleRow(data); }
// ?serviceDue=true is now a declared query param on GET /transport/vehicles and
// filters server-side against the tenant-local day; it used to be dropped by the
// controller, so this "due for service" view returned the ENTIRE fleet.
export async function fetchVehiclesDueService(_tenantId?: string): Promise<VehicleRow[]> { const { data } = await backendApi.get<RawVehicleWireRow[]>('/transport/vehicles', { params: { serviceDue: 'true' } }); return mapVehicleRows(data); }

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
