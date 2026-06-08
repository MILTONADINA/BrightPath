/**
 * Inventory API Service
 *
 * Handles inventory item management operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface InventoryItem {
  id: string;
  tenant_id: string;
  item_name: string;
  item_code?: string;
  category?: string;
  quantity: number;
  unit?: string;
  unit_price?: number;
  reorder_level?: number;
  location?: string;
  supplier?: string;
  created_at: string;
  updated_at: string;
}

export interface NewInventoryItem {
  item_name: string;
  category?: string;
  quantity: number;
  unit?: string;
  unit_price?: number;
  reorder_level?: number;
}

// ============================================================================
// INVENTORY ITEMS
// ============================================================================

export async function fetchInventoryItems(_tenantId?: string): Promise<InventoryItem[]> {
  // NOTE: the backend has no /assets/inventory route yet, so this currently
  // 404/400s. Degrade gracefully to an empty list so the page renders an
  // empty state instead of crashing or surfacing a raw error.
  try {
    const { data } = await backendApi.get<InventoryItem[] | { data: InventoryItem[] }>(
      '/assets/inventory',
    );
    return Array.isArray(data) ? data : (data?.data ?? []);
  } catch {
    return [];
  }
}

export async function createInventoryItem(
  item: NewInventoryItem,
  _tenantId?: string
): Promise<InventoryItem> {
  const { data } = await backendApi.post<InventoryItem>('/assets/inventory', item);
  return data;
}

export async function updateInventoryItem(
  id: string,
  updates: Partial<InventoryItem>
): Promise<InventoryItem> {
  const { data } = await backendApi.patch<InventoryItem>(`/assets/inventory/${id}`, updates);
  return data;
}

export async function deleteInventoryItem(id: string): Promise<void> {
  await backendApi.delete(`/assets/inventory/${id}`);
}
