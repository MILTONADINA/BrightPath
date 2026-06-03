/**
 * Transport API - Vehicles, Trips, Fuel Logs & Officer Stats
 */

import { backendApi } from '../backendApi';
import type { Vehicle, TransportTrip, FuelLog, TransportOfficerStats } from './routes';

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

export async function fetchTransportTrips(_tenantId?: string, limit: number = 20): Promise<TransportTrip[]> { const { data } = await backendApi.get<TransportTrip[]>('/transport/trips', { params: { limit: String(limit) } }); return data; }
export async function fetchTodayTrips(_tenantId?: string): Promise<TransportTrip[]> { const { data } = await backendApi.get<TransportTrip[]>('/transport/trips/today'); return data; }
export async function createTransportTrip(_tenantId: string, input: Omit<TransportTrip, 'id' | 'tenant_id' | 'created_at' | 'updated_at' | 'vehicle' | 'route'>): Promise<TransportTrip> { const { data } = await backendApi.post<TransportTrip>('/transport/trips', input); return data; }
export async function updateTransportTrip(tripId: string, updates: Partial<TransportTrip>): Promise<TransportTrip> { const { data } = await backendApi.patch<TransportTrip>(`/transport/trips/${tripId}`, updates); return data; }
export async function updateTripStatus(tripId: string, status: TransportTrip['status']): Promise<TransportTrip> { return updateTransportTrip(tripId, { status }); }

// ============================================
// Fuel Log Functions
// ============================================

export async function fetchFuelLogs(_tenantId?: string, limit: number = 15): Promise<FuelLog[]> { const { data } = await backendApi.get<FuelLog[]>('/transport/fuel-logs', { params: { limit: String(limit) } }); return data; }
export async function createFuelLog(_tenantId: string, input: Omit<FuelLog, 'id' | 'tenant_id' | 'created_at' | 'vehicle'>): Promise<FuelLog> { const { data } = await backendApi.post<FuelLog>('/transport/fuel-logs', input); return data; }

// ============================================
// Transport Officer Dashboard Stats
// ============================================

export async function fetchTransportOfficerStats(_tenantId?: string): Promise<TransportOfficerStats> { const { data } = await backendApi.get<TransportOfficerStats>('/transport/officer-stats'); return data; }
