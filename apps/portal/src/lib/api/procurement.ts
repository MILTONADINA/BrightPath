/**
 * Procurement API Service
 *
 * Handles requisitions, purchase orders, and suppliers.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 *
 * NOTE: every fetcher accepts a leading `_tenantId` argument that the calling
 * hooks pass for cache-key/convention parity (see useProcurement.ts). It is NOT
 * forwarded to the backend (tenant is derived from the JWT) — but the parameter
 * MUST be declared so the real arguments bind to the correct positions. Omitting
 * it shifts every subsequent argument by one (the round-24 bursar defect class):
 * a tenant UUID would land in the request body/limit and the real payload would
 * be dropped, silently sending an all-undefined body.
 */

import { backendApi } from './backendApi';
import { toExactMoneyString } from '@/lib/exact-money';
import type { BoundedPage } from '@/lib/api/bounded-page';

// ============================================================================
// TYPES
// ============================================================================

export interface PurchaseRequisition {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  title: string;
  category?: string | null;
  description?: string | null;
  estimated_cost: string | null;
  /** Null only for a legacy row whose historical denomination is unknowable. */
  currency: string | null;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'pending' | 'approved' | 'rejected' | 'processing' | 'completed';
  requested_by?: string | null;
  approved_at?: string | null;
  created_at: string;
}

export interface PurchaseOrder {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  po_number: string;
  supplier_id?: string | null;
  total_amount: string;
  /** Null only for a legacy row whose historical denomination is unknowable. */
  currency: string | null;
  status: 'pending' | 'processing' | 'delivered' | 'completed' | 'cancelled';
  order_date: string;
  expected_delivery?: string | null;
  suppliers?: { name: string };
}

export interface Supplier {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  name: string;
  category?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  rating?: number | null;
  is_active: boolean;
}

export interface ProcurementStats {
  pendingRequisitions: number;
  approvedRequisitions: number;
  activePOs: number;
  suppliers: number;
  /** Current setting used solely for a future requisition input. */
  creationCurrency: string | null;
  /** Exact row-currency totals for this tenant-local calendar month. */
  monthlySpendByCurrency: Array<{ currency: string; amount: string }>;
  /** Legacy monthly orders excluded because their historical unit is unknown. */
  unmeasuredMonthlyOrders: number;
  /** Mean days from requisition to approval; null when nothing was approved. */
  avgApprovalDays: number | null;
  /** Most-requested category with its real share; null when there are none. */
  topCategory: { category: string; count: number; percentage: number } | null;
  totalRequisitions: number;
}

export interface CreateRequisitionInput {
  clientRequestId: string;
  organizationId?: string;
  title: string;
  category: string;
  description?: string;
  /** Exact decimal text; never parsed through an IEEE-754 number. */
  estimatedCost: string;
  priority: PurchaseRequisition['priority'];
}

// ============================================================================
// STATS
// ============================================================================

/**
 * Fetch procurement stats.
 */
export async function fetchProcurementStats(
  _tenantId: string,
): Promise<ProcurementStats> {
  const { data } = await backendApi.get<ProcurementStats>(
    '/finance/procurement/stats',
  );
  return data;
}

// ============================================================================
// REQUISITIONS
// ============================================================================

/**
 * Fetch requisitions.
 */
export async function fetchRequisitions(
  _tenantId: string,
  limit = 20,
): Promise<BoundedPage<PurchaseRequisition>> {
  const { data } = await backendApi.get<BoundedPage<PurchaseRequisition>>(
    '/finance/procurement/requisitions',
    { params: { limit } },
  );
  return data;
}

/**
 * Create requisition.
 */
export async function createRequisition(
  _tenantId: string,
  input: CreateRequisitionInput,
): Promise<PurchaseRequisition> {
  const { data } = await backendApi.post<PurchaseRequisition>(
    '/finance/procurement/requisitions',
    {
      client_request_id: input.clientRequestId,
      title: input.title,
      ...(input.organizationId
        ? { organization_id: input.organizationId }
        : {}),
      category: input.category,
      description: input.description,
      estimated_cost: toExactMoneyString(input.estimatedCost, 'estimated_cost'),
      priority: input.priority,
    },
  );
  return data;
}

/**
 * Update requisition status.
 */
export async function updateRequisitionStatus(
  reqId: string,
  status: 'approved' | 'rejected',
): Promise<PurchaseRequisition> {
  const { data } = await backendApi.patch<PurchaseRequisition>(
    `/finance/procurement/requisitions/${reqId}`,
    { status },
  );
  return data;
}

// ============================================================================
// PURCHASE ORDERS
// ============================================================================

/**
 * Fetch purchase orders.
 */
export async function fetchPurchaseOrders(
  _tenantId: string,
  limit = 15,
): Promise<PurchaseOrder[]> {
  const { data } = await backendApi.get<PurchaseOrder[]>(
    '/finance/procurement/orders',
    { params: { limit } },
  );
  return data;
}

// ============================================================================
// SUPPLIERS
// ============================================================================

/**
 * Fetch suppliers.
 */
export async function fetchSuppliers(_tenantId: string): Promise<Supplier[]> {
  const { data } = await backendApi.get<Supplier[]>(
    '/finance/procurement/suppliers',
  );
  return data;
}
