/**
 * Stores/Inventory API Service
 *
 * Handles store inventory, transactions, and requisitions.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { normalizeExactMoney } from '@/lib/exact-money';
import { isExactStoreQuantity } from '@/lib/store-quantity';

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
  /**
   * Read-only projection of the signed stock ledger (FR-009), serialized as an
   * exact DECIMAL(10,2) string. Display it; never offer it as an editable field.
   */
  readonly current_quantity: string;
  min_stock_level: string | null;
  max_stock_level: string | null;
  /** PostgreSQL DECIMAL(10,2) is serialized as an exact decimal string. */
  unit_cost: string | null;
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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function decodeNullableQuantity(value: unknown, field: string): string | null {
  if (value === null) return null;
  if (!isExactStoreQuantity(value)) {
    throw new Error(`Store item ${field} must be an exact decimal string`);
  }
  return value;
}

export function decodeStoreItem(value: unknown): StoreItem {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string') {
    throw new Error('Store item contract is unavailable');
  }
  if (!isExactStoreQuantity(value.current_quantity)) {
    throw new Error('Store item current_quantity must be an exact decimal string');
  }
  const minStockLevel = decodeNullableQuantity(value.min_stock_level, 'min_stock_level');
  const maxStockLevel = decodeNullableQuantity(value.max_stock_level, 'max_stock_level');
  if (
    value.unit_cost !== null &&
    (typeof value.unit_cost !== 'string' || normalizeExactMoney(value.unit_cost) === null)
  ) {
    throw new Error('Store item unit_cost must be an exact decimal string or null');
  }
  return {
    ...(value as unknown as StoreItem),
    current_quantity: value.current_quantity,
    min_stock_level: minStockLevel,
    max_stock_level: maxStockLevel,
    unit_cost: value.unit_cost as string | null,
  };
}

function decodeStoreItemsPage(value: unknown): StoreItemsPage {
  if (!isRecord(value) || !Array.isArray(value.items) || !isRecord(value.meta)) {
    throw new Error('Store items page contract is unavailable');
  }
  const { page, limit, total, hasMore } = value.meta;
  if (
    !Number.isSafeInteger(page) ||
    !Number.isSafeInteger(limit) ||
    !Number.isSafeInteger(total) ||
    (page as number) < 1 ||
    (limit as number) < 1 ||
    (total as number) < 0 ||
    typeof hasMore !== 'boolean'
  ) {
    throw new Error('Store items page metadata is unavailable');
  }
  return {
    items: value.items.map(decodeStoreItem),
    meta: {
      page: page as number,
      limit: limit as number,
      total: total as number,
      hasMore,
    },
  };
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
  const { data } = await backendApi.get<unknown>('/assets/stores/items', {
    params: { search: searchTerm, limit: String(limit), page: String(page) },
  });
  return decodeStoreItemsPage(data);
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
  const { data } = await backendApi.get<unknown>(`/assets/stores/items/${itemId}`);
  return decodeStoreItem(data);
}

// FR-009/FR-011 (BP-BLUEPRINT-0754-001, BP-BLUEPRINT-0755-001): there is no
// client call that sets an item's on-hand quantity. `current_quantity` is a
// read-only projection of the backend stock ledger; PATCH
// /assets/stores/items/:id refuses it with STOCK.PROJECTION.READ_ONLY. Stock
// changes go through adjustStock (one signed movement per intent) and count
// differences through a count, variance and authorized correction.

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
  // FR-010 (BP-BLUEPRINT-0754-001): stable operation id; the backend applies
  // one movement per intent and replays return that movement.
  intent_id: string;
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
  // The backend appends one signed ledger movement ATOMICALLY (item locked
  // FOR UPDATE, withdrawal checked against the ledger balance, projection
  // refreshed from the ledger sum, transaction row written, one $transaction).
  // The ledger is the single source of truth for on-hand; the client never
  // computes or sends an absolute quantity.
  await createStoreTransaction(tenantId, {
    intent_id: crypto.randomUUID(),
    item_id: itemId,
    type: action === 'in' ? 'stock_in' : 'stock_out',
    quantity: adjustmentQuantity,
    reason,
    reference,
  });

  // Re-fetch the item so callers see the post-movement projection rather than
  // a client-computed absolute.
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
