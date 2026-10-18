/**
 * Assets API Service
 *
 * Handles asset and inventory management.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface AssetCategory {
  id: string;
  tenant_id: string;
  category_name: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface Asset {
  id: string;
  tenant_id: string;
  asset_name: string;
  description?: string;
  serial_number?: string;
  model?: string;
  manufacturer?: string;
  purchase_date?: string;
  // `assets.purchase_price` is `@db.Decimal(12,2)`: Prisma serialises it OUT as
  // a string, and CreateAssetDto/UpdateAssetDto guard it with @IsExactMoney,
  // which rejects a JSON number IN (INV-MONEY-002). String on both legs.
  purchase_price?: string;
  current_value?: string;
  supplier?: string;
  warranty_expiry?: string;
  status: 'available' | 'assigned' | 'maintenance' | 'retired';
  condition: 'excellent' | 'good' | 'fair' | 'poor';
  location?: string;
  category_id?: string;
  assigned_to?: string;
  assignment_notes?: string;
  created_at: string;
  updated_at: string;
  category?: AssetCategory;
}

export interface CreateAssetInput {
  asset_name: string;
  description?: string;
  serial_number?: string;
  model?: string;
  manufacturer?: string;
  purchase_date?: string;
  // Exact decimal string — see Asset.purchase_price. CreateAssetDto's
  // @IsExactMoney 400s a JSON number.
  purchase_price?: string;
  current_value?: string;
  supplier?: string;
  warranty_expiry?: string;
  condition?: Asset['condition'];
  location?: string;
  category_id?: string;
}

// ============================================
// API Functions
// ============================================

export async function fetchAssetCategories(): Promise<AssetCategory[]> {
  const { data } = await backendApi.get<AssetCategory[]>('/assets/categories');
  return data;
}

export async function createAssetCategory(
  input: Partial<AssetCategory>
): Promise<AssetCategory> {
  const { data } = await backendApi.post<AssetCategory>('/assets/categories', input);
  return data;
}

export async function fetchAssets(filters?: {
  category_id?: string;
  status?: Asset['status'];
  assigned_to?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{ data: Asset[]; total: number }> {
  // F-043: backend now returns a single envelope { success, data: Asset[], meta }.
  // The backendApi response interceptor unwraps it to the bare `data` array, so
  // `data` here is Asset[]. Re-wrap into the { data, total } shape this
  // function's callers (AssetInventory/AssetManagement/AssetsDashboard) read.
  const { data } = await backendApi.get<Asset[]>('/assets', {
    params: filters,
  });
  const assets = Array.isArray(data) ? data : [];
  return { data: assets, total: assets.length };
}

export async function fetchAssetById(id: string): Promise<Asset> {
  const { data } = await backendApi.get<Asset>(`/assets/${id}`);
  return data;
}

export async function createAsset(input: CreateAssetInput): Promise<Asset> {
  const { data } = await backendApi.post<Asset>('/assets', input);
  return data;
}

export async function updateAsset(id: string, input: Partial<Asset>): Promise<Asset> {
  const { data } = await backendApi.patch<Asset>(`/assets/${id}`, input);
  return data;
}

export async function deleteAsset(id: string): Promise<void> {
  await backendApi.delete(`/assets/${id}`);
}

export async function assignAsset(
  id: string,
  assignedTo: string,
  notes?: string
): Promise<Asset> {
  const { data } = await backendApi.post<Asset>(`/assets/${id}/assign`, {
    assignedTo,
    notes,
  });
  return data;
}

export async function unassignAsset(id: string): Promise<Asset> {
  const { data } = await backendApi.post<Asset>(`/assets/${id}/unassign`);
  return data;
}

export async function getAssetStats(): Promise<{
  total: number;
  available: number;
  assigned: number;
  maintenance: number;
  retired: number;
}> {
  // R31-06: backend route is GET /assets/stats/overview
  // (AssetsAssignmentsController @Get('stats/overview')); a bare /assets/stats
  // would fall through to @Get(':id') and 400/404.
  const { data } = await backendApi.get<{
    total: number;
    available: number;
    assigned: number;
    maintenance: number;
    retired: number;
  }>('/assets/stats/overview');
  return data;
}
