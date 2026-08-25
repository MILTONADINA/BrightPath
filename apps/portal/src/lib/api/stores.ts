/**
 * Stores/Inventory API Service
 *
 * Handles store inventory, transactions, and requisitions.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface StoreItem {
  id: string;
  tenant_id: string;
  name: string;
  sku?: string | null;
  category?: string | null;
  description?: string | null;
  unit?: string | null;
  current_quantity: number;
  min_stock_level?: number | null;
  max_stock_level?: number | null;
  unit_cost?: number | null;
  location?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StoreTransaction {
  id: string;
  tenant_id: string;
  item_id: string;
  type: 'stock_in' | 'stock_out';
  quantity: number;
  reason?: string | null;
  reference?: string | null;
  performed_by?: string | null;
  created_at: string;
  store_item?: { name: string; sku?: string | null };
}

export interface StoreRequisition {
  id: string;
  tenant_id: string;
  item_name: string;
  quantity: number;
  department?: string | null;
  requested_by?: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'fulfilled';
  notes?: string | null;
  processed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoresStats {
  totalItems: number;
  lowStock: number;
  outOfStock: number;
  pendingRequests: number;
}

export interface StoreItemsPage {
  items: StoreItem[];
  meta: { page: number; limit: number; total: number; hasMore: boolean };
}

// ============================================
// Stats Functions
// ============================================

export async function fetchStoresStats(_tenantId?: string): Promise<StoresStats> {
  const { data } = await backendApi.get<StoresStats>('/assets/stores/stats');
  return data;
}

// ============================================
// Store Item Functions
// ============================================

export async function fetchStoreItems(
  _tenantId?: string,
  searchTerm?: string,
  limit: number = 50,
  page: number = 1,
): Promise<StoreItemsPage> {
  const { data } = await backendApi.get<StoreItemsPage>('/assets/stores/items', {
    params: { search: searchTerm, limit: String(limit), page: String(page) },
  });
  return data;
}

export async function fetchAllStoreItemsForReport(
  tenantId?: string,
  searchTerm?: string,
): Promise<StoreItem[]> {
  const first = await fetchStoreItems(tenantId, searchTerm, 100, 1);
  // Browser-side materialisation is intentionally bounded. Above this ceiling,
  // the report remains unavailable instead of exporting a partial inventory.
  if (first.meta.total > 10_000) {
    throw new Error('Inventory is too large for a complete browser export');
  }
  const items = [...first.items];
  for (let page = 2; items.length < first.meta.total; page += 1) {
    const next = await fetchStoreItems(tenantId, searchTerm, 100, page);
    items.push(...next.items);
    if (!next.meta.hasMore) break;
  }
  if (items.length !== first.meta.total) {
    throw new Error('Inventory changed during export; refresh and try again');
  }
  return items;
}

export async function fetchStoreItem(itemId: string): Promise<StoreItem> {
  const { data } = await backendApi.get<StoreItem>(`/assets/stores/items/${itemId}`);
  return data;
}

export async function updateStoreItemQuantity(
  itemId: string,
  newQuantity: number
): Promise<StoreItem> {
  const { data } = await backendApi.patch<StoreItem>(`/assets/stores/items/${itemId}`, {
    current_quantity: newQuantity,
  });
  return data;
}

// ============================================
// Store Transaction Functions
// ============================================

export async function fetchStoreTransactions(
  _tenantId?: string,
  limit: number = 20
): Promise<StoreTransaction[]> {
  const { data } = await backendApi.get<StoreTransaction[]>('/assets/stores/transactions', {
    params: { limit: String(limit) },
  });
  return data;
}

export interface CreateTransactionInput {
  item_id: string;
  type: StoreTransaction['type'];
  quantity: number;
  reason?: string;
  reference?: string;
}

export async function createStoreTransaction(
  _tenantId: string,
  input: CreateTransactionInput
): Promise<StoreTransaction> {
  const { data } = await backendApi.post<StoreTransaction>(
    '/assets/stores/transactions',
    input
  );
  return data;
}

export async function adjustStock(
  tenantId: string,
  itemId: string,
  adjustmentQuantity: number,
  action: 'in' | 'out',
  reason: string,
  reference?: string
): Promise<StoreItem> {
  // The backend records the movement ATOMICALLY (re-reads on-hand under
  // FOR UPDATE, then increments/decrements current_quantity and writes the
  // transaction row in one $transaction). It is the single source of truth for
  // on-hand. We must NOT compute a new absolute from a stale client value and
  // PATCH it back — that would clobber any concurrent movement (lost update).
  await createStoreTransaction(tenantId, {
    item_id: itemId,
    type: action === 'in' ? 'stock_in' : 'stock_out',
    quantity: adjustmentQuantity,
    reason,
    reference,
  });

  // Re-fetch the authoritative item so callers see the backend's post-movement
  // current_quantity rather than a client-computed absolute.
  return fetchStoreItem(itemId);
}

// ============================================
// Store Requisition Functions
// ============================================

export async function fetchStoreRequisitions(
  _tenantId?: string,
  status?: StoreRequisition['status']
): Promise<StoreRequisition[]> {
  const { data } = await backendApi.get<StoreRequisition[]>('/assets/stores/requisitions', {
    params: status ? { status } : undefined,
  });
  return data;
}

export async function processRequisition(
  requisitionId: string,
  status: 'approved' | 'rejected'
): Promise<StoreRequisition> {
  const { data } = await backendApi.patch<StoreRequisition>(
    `/assets/stores/requisitions/${requisitionId}`,
    { status }
  );
  return data;
}
