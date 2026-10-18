/**
 * Lab Technician API Service
 *
 * Handles lab equipment, maintenance, and chemical inventory.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { fetchAllLabPages } from './labTechPagination';
import { decodeLabMaintenanceMoney, exactLabMaintenanceCost } from './lab-maintenance-money';

// ============================================================================
// TYPES - EQUIPMENT
// ============================================================================

export type EquipmentStatus = 'operational' | 'under_maintenance' | 'out_of_order';

export interface LabEquipment {
  id: string;
  tenant_id: string;
  name: string;
  asset_code?: string | null;
  description?: string | null;
  category?: string | null;
  location?: string | null;
  status: EquipmentStatus;
  condition?: string | null;
  purchase_date?: string | null;
  // `lab_equipment.purchase_price` is `@db.Decimal(12,2)`: Prisma serialises it
  // OUT as a string, and CreateEquipmentDto guards it with @IsExactMoney, which
  // rejects a JSON number IN (INV-MONEY-002). String on both legs.
  purchase_price?: string | null;
  warranty_expiry?: string | null;
  last_maintenance?: string | null;
  next_maintenance?: string | null;
  serial_number?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// TYPES - MAINTENANCE
// ============================================================================

export type MaintenanceStatus = 'pending' | 'completed' | 'cancelled';

export interface LabMaintenance {
  id: string;
  tenant_id: string;
  equipment_id: string;
  type: string;
  description?: string | null;
  scheduled_date: string;
  completed_date?: string | null;
  status: MaintenanceStatus;
  performed_by?: string | null;
  // `lab_maintenance.cost` is `@db.Decimal(10,2)`: exact string on both the
  // Prisma response and the @IsExactMoney-guarded request boundary.
  cost?: string | null;
  parts_used?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
  lab_equipment?: { name: string; asset_code?: string };
}

// ============================================================================
// TYPES - CHEMICALS
// ============================================================================

export interface LabChemical {
  id: string;
  tenant_id: string;
  name: string;
  formula?: string | null;
  cas_number?: string | null;
  category?: string | null;
  quantity: number;
  unit?: string | null;
  min_quantity?: number | null;
  location?: string | null;
  hazard_class?: string | null;
  storage_conditions?: string | null;
  expiry_date?: string | null;
  supplier?: string | null;
  msds_available?: boolean;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// TYPES - STATS
// ============================================================================

export interface LabStats {
  totalEquipment: number;
  operational: number;
  pendingMaintenance: number;
  lowStock: number;
}

// ============================================================================
// STATS
// ============================================================================

/**
 * Fetch lab dashboard statistics.
 */
export async function fetchLabStats(): Promise<LabStats> {
  const { data } = await backendApi.get<LabStats>('/lab/stats');
  return data;
}

// ============================================================================
// EQUIPMENT
// ============================================================================

/**
 * Fetch lab equipment with optional filters.
 */
export async function fetchLabEquipment(
  searchTerm?: string,
  limit = 50
): Promise<LabEquipment[]> {
  return fetchAllLabPages<LabEquipment>(
    '/lab/equipment',
    { search: searchTerm },
    Math.min(Math.max(limit, 1), 100),
  );
}

/**
 * Fetch equipment by ID.
 */
export async function fetchEquipmentById(id: string): Promise<LabEquipment> {
  const { data } = await backendApi.get<LabEquipment>(`/lab/equipment/${id}`);
  return data;
}

/**
 * Create lab equipment.
 */
export async function createEquipment(
  input: Omit<LabEquipment, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<LabEquipment> {
  const { data } = await backendApi.post<LabEquipment>('/lab/equipment', input);
  return data;
}

/**
 * Update equipment status.
 */
export async function updateEquipmentStatus(
  equipmentId: string,
  status: EquipmentStatus
): Promise<LabEquipment> {
  const { data } = await backendApi.patch<LabEquipment>(
    `/lab/equipment/${equipmentId}/status`,
    { status }
  );
  return data;
}

/**
 * Update equipment details.
 */
export async function updateEquipment(
  id: string,
  input: Partial<LabEquipment>
): Promise<LabEquipment> {
  const { data } = await backendApi.patch<LabEquipment>(
    `/lab/equipment/${id}`,
    input
  );
  return data;
}

// ============================================================================
// MAINTENANCE
// ============================================================================

/**
 * Fetch lab maintenance records.
 */
export async function fetchLabMaintenance(limit = 20): Promise<LabMaintenance[]> {
  const rows = await fetchAllLabPages<LabMaintenance>(
    '/lab/maintenance',
    { status: 'pending' },
    Math.min(Math.max(limit, 1), 100),
  );
  return rows.map(decodeLabMaintenanceMoney);
}

/**
 * Fetch maintenance by equipment.
 */
export async function fetchMaintenanceByEquipment(
  equipmentId: string
): Promise<LabMaintenance[]> {
  const rows = await fetchAllLabPages<LabMaintenance>(
    '/lab/maintenance',
    { equipmentId },
    100,
  );
  return rows.map(decodeLabMaintenanceMoney);
}

export interface CreateMaintenanceInput {
  equipmentId: string;
  type: string;
  description?: string;
  scheduledDate: string;
  cost?: string;
}

/**
 * Create a maintenance record.
 */
export async function createLabMaintenance(
  input: CreateMaintenanceInput
): Promise<LabMaintenance> {
  const { data } = await backendApi.post<unknown>('/lab/maintenance', {
    equipment_id: input.equipmentId,
    type: input.type,
    description: input.description,
    scheduled_date: input.scheduledDate,
    cost: exactLabMaintenanceCost(input.cost),
  });
  return decodeLabMaintenanceMoney(data) as LabMaintenance;
}

/**
 * Complete a maintenance record.
 */
export async function completeLabMaintenance(
  maintenanceId: string
): Promise<LabMaintenance> {
  const { data } = await backendApi.post<unknown>(
    `/lab/maintenance/${maintenanceId}/complete`
  );
  return decodeLabMaintenanceMoney(data) as LabMaintenance;
}

// ============================================================================
// CHEMICALS
// ============================================================================

/**
 * Fetch lab chemicals.
 */
export async function fetchLabChemicals(): Promise<LabChemical[]> {
  return fetchAllLabPages<LabChemical>('/lab/chemicals', {}, 100);
}

/**
 * Fetch low stock chemicals.
 */
export async function fetchLowStockChemicals(): Promise<LabChemical[]> {
  return fetchAllLabPages<LabChemical>(
    '/lab/chemicals',
    { lowStock: 'true' },
    100,
  );
}

/**
 * Create a chemical record.
 */
export async function createChemical(
  input: Omit<LabChemical, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<LabChemical> {
  const { data } = await backendApi.post<LabChemical>('/lab/chemicals', input);
  return data;
}

/**
 * Update a chemical record.
 */
export async function updateChemical(
  id: string,
  input: Partial<LabChemical>
): Promise<LabChemical> {
  const { data } = await backendApi.patch<LabChemical>(
    `/lab/chemicals/${id}`,
    input
  );
  return data;
}
