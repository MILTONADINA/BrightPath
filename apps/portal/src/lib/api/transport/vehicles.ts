/**
 * Transport API - Vehicles, Trips, Fuel Logs & Officer Stats
 */

import { backendApi } from '../backendApi';
import { fetchAllTransportVehicleRows } from '../transport-vehicle-pages';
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
 * These routes are implemented. Read failures therefore propagate to React
 * Query so an outage cannot masquerade as a genuinely empty fleet day.
 */
export const TRANSPORT_TRIPS_AVAILABLE = true;
export const TRANSPORT_FUEL_AVAILABLE = true;

// ============================================
// Vehicle Functions
// ============================================

// Every vehicle read goes through mapVehicleRow(s): the backend returns raw
// transport_vehicles rows (vehicle_registration / vehicle_type /
// next_service_due), which are NOT the names the portal's `Vehicle` interface
// declares. See vehicle-row-mapper.ts for the symptoms this caused.
async function fetchAllVehiclePages(filters: Record<string, string> = {}): Promise<VehicleRow[]> {
  return mapVehicleRows(await fetchAllTransportVehicleRows<RawVehicleWireRow>(filters));
}
export async function fetchVehicles(_tenantId?: string): Promise<VehicleRow[]> { return fetchAllVehiclePages(); }
export async function fetchVehicle(vehicleId: string): Promise<VehicleRow> { const { data } = await backendApi.get<RawVehicleWireRow>(`/transport/vehicles/${vehicleId}`); return mapVehicleRow(data); }
// Each call is one user intent: the backend records `intent_id` once, so a replayed request changes nothing.
export async function createVehicle(_tenantId: string, input: VehicleWriteInput): Promise<VehicleRow> { const { data } = await backendApi.post<RawVehicleWireRow>('/transport/vehicles', { ...toVehicleWritePayload(input, 'create'), intent_id: crypto.randomUUID() }); return mapVehicleRow(data); }
export async function updateVehicle(vehicleId: string, updates: VehicleWriteInput): Promise<VehicleRow> { const { data } = await backendApi.patch<RawVehicleWireRow>(`/transport/vehicles/${vehicleId}`, { ...toVehicleWritePayload(updates, 'update'), intent_id: crypto.randomUUID() }); return mapVehicleRow(data); }
// ?serviceDue=true is now a declared query param on GET /transport/vehicles and
// filters server-side against the tenant-local day; it used to be dropped by the
// controller, so this "due for service" view returned the ENTIRE fleet.
export async function fetchVehiclesDueService(_tenantId?: string): Promise<VehicleRow[]> { return fetchAllVehiclePages({ serviceDue: 'true' }); }

// ============================================
// Transport Trip Functions
// ============================================

export async function fetchTransportTrips(_tenantId?: string, limit: number = 20): Promise<TransportTrip[]> { const { data } = await backendApi.get<TransportTrip[]>('/transport/trips', { params: { limit: String(limit) } }); return data; }
const TODAY_TRIPS_PAGE_SIZE = 100;
const TODAY_TRIPS_MAX_PAGES = 1000;
/** Reads every page of today's trips (backend pages at <=100) so >100 trips are never silently dropped. */
export async function fetchTodayTrips(_tenantId?: string): Promise<TransportTrip[]> {
  const all: TransportTrip[] = [];
  for (let page = 1; page <= TODAY_TRIPS_MAX_PAGES; page += 1) {
    const { data } = await backendApi.get<TransportTrip[]>('/transport/trips/today', { params: { limit: String(TODAY_TRIPS_PAGE_SIZE), page: String(page) } });
    all.push(...data);
    if (data.length < TODAY_TRIPS_PAGE_SIZE) return all;
  }
  throw new Error('Today trips exceeded the page bound');
}
/** What the form collects, before the submission gets its intent id. */
export type TransportTripDraft = Omit<TransportTrip, 'id' | 'tenant_id' | 'created_at' | 'updated_at' | 'vehicle' | 'route'>;
/** `intent_id` makes the create durably idempotent: a retry of the same submission returns the committed trip. */
export type CreateTransportTripInput = TransportTripDraft & { intent_id: string };
/** The form's "nothing picked" is ""; the backend takes an absent key, never a blank UUID. */
function withoutBlankReferences(input: CreateTransportTripInput): CreateTransportTripInput {
  const { route_id, driver_id, ...rest } = input;
  return { ...rest, ...(route_id ? { route_id } : {}), ...(driver_id ? { driver_id } : {}) };
}
export async function createTransportTrip(_tenantId: string, input: CreateTransportTripInput): Promise<TransportTrip> { const { data } = await backendApi.post<TransportTrip>('/transport/trips', withoutBlankReferences(input)); return data; }
/** PATCH body: the backend rejects `route_id: null` (400), so the route can be changed but not cleared. */
/** Only the fields `UpdateTripDto` whitelists: the backend 400s on anything else (`id`, `tenant_id`, `vehicle_id`, ...). */
export type TransportTripUpdate = Partial<Pick<TransportTrip, 'status' | 'driver_id' | 'trip_date' | 'departure_time' | 'arrival_time' | 'purpose' | 'passengers' | 'notes'>> & { route_id?: string };
export async function updateTransportTrip(tripId: string, updates: TransportTripUpdate): Promise<TransportTrip> { const { data } = await backendApi.patch<TransportTrip>(`/transport/trips/${tripId}`, updates); return data; }
export async function updateTripStatus(tripId: string, status: TransportTrip['status']): Promise<TransportTrip> { return updateTransportTrip(tripId, { status }); }

// ============================================
// Fuel Log Functions
// ============================================

export async function fetchFuelLogs(_tenantId?: string, limit: number = 15): Promise<FuelLog[]> { const { data } = await backendApi.get<FuelLog[]>('/transport/fuel-logs', { params: { limit: String(limit) } }); return data; }
export async function createFuelLog(_tenantId: string, input: Omit<FuelLog, 'id' | 'tenant_id' | 'created_at' | 'vehicle' | 'recorded_by'>): Promise<FuelLog> { const { data } = await backendApi.post<FuelLog>('/transport/fuel-logs', input); return data; }

// ============================================
// Transport Officer Dashboard Stats
// ============================================

export async function fetchTransportOfficerStats(_tenantId?: string): Promise<TransportOfficerStats> { const { data } = await backendApi.get<TransportOfficerStats>('/transport/officer-stats'); return data; }

export interface TransportDriverRow {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  license_number: string;
  license_expiry: string;
  status: string;
  organization_id: string;
}

export interface TransportDriverPage {
  items: TransportDriverRow[];
  meta: { page: number; limit: number; total: number; hasMore: boolean };
}

export async function fetchTransportDrivers(
  page = 1,
  limit = 50,
  search?: string,
): Promise<TransportDriverPage> {
  const { data } = await backendApi.get<TransportDriverPage>('/transport/drivers', {
    params: { page: String(page), limit: String(limit), ...(search ? { search } : {}) },
  });
  return data;
}
