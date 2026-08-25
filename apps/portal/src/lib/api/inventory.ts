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
  // `inventory_items.unit_price` is `@db.Decimal`: Prisma serialises it OUT as
  // a string, and Create/UpdateInventoryItemDto guard it with @IsExactMoney,
  // which rejects a JSON number IN (INV-MONEY-002). String on both legs.
  unit_price?: string;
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
  // Exact decimal string — see InventoryItem.unit_price.
  unit_price?: string;
  reorder_level?: number;
}

export interface InventoryPage {
  data: InventoryItem[];
  meta: { page: number; limit: number; total: number; hasMore: boolean };
}

export interface InventoryListQuery {
  page?: number;
  limit?: number;
  search?: string;
}

// ============================================================================
// INVENTORY ITEMS
// ============================================================================

export async function fetchInventoryItems(query: InventoryListQuery = {}): Promise<InventoryPage> {
  // INV-TRUTH-001: AssetInventoryController now wires this route; a rejected
  // read is an outage, not evidence that the tenant owns no inventory.
  // INV-TRUTH-004: the authoritative route is a stable max-100 page. Preserve
  // its completeness metadata so older stock can be reached instead of making
  // a capped newest slice look like the complete inventory register.
  const params = {
    page: query.page ?? 1,
    limit: query.limit ?? 50,
    ...(query.search?.trim() ? { search: query.search.trim() } : {}),
  };
  const { data } = await backendApi.get<InventoryPage>('/assets/inventory', { params });
  if (
    !Array.isArray(data?.data) ||
    typeof data.meta?.page !== 'number' ||
    typeof data.meta?.limit !== 'number' ||
    typeof data.meta?.total !== 'number' ||
    typeof data.meta?.hasMore !== 'boolean'
  ) {
    throw new Error('Inventory page contract is unavailable');
  }
  return data;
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
