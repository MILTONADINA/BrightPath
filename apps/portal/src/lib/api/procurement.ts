/**
 * Procurement API Service
 *
 * Handles requisitions, purchase orders, and suppliers.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface PurchaseRequisition {
  id: string;
  tenant_id: string;
  title: string;
  category?: string | null;
  description?: string | null;
  estimated_cost: number;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'pending' | 'approved' | 'rejected' | 'processing' | 'completed';
  requested_by?: string | null;
  approved_at?: string | null;
  created_at: string;
}

export interface PurchaseOrder {
  id: string;
  tenant_id: string;
  po_number: string;
  supplier_id?: string | null;
  total_amount: number;
  status: 'pending' | 'processing' | 'delivered' | 'completed' | 'cancelled';
  order_date: string;
  expected_delivery?: string | null;
  suppliers?: { name: string };
}

export interface Supplier {
  id: string;
  tenant_id: string;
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
}

export interface CreateRequisitionInput {
  title: string;
  category: string;
  description?: string;
  estimatedCost: number;
  priority: PurchaseRequisition['priority'];
}

// ============================================================================
// STATS
// ============================================================================

/**
 * Fetch procurement stats.
 */
export async function fetchProcurementStats(): Promise<ProcurementStats> {
  const { data } = await backendApi.get<ProcurementStats>(
    '/finance/procurement/stats'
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
  limit = 20
): Promise<PurchaseRequisition[]> {
  const { data } = await backendApi.get<PurchaseRequisition[]>(
    '/finance/procurement/requisitions',
    { params: { limit } }
  );
  return data;
}

/**
 * Create requisition.
 */
export async function createRequisition(
  input: CreateRequisitionInput
): Promise<PurchaseRequisition> {
  const { data } = await backendApi.post<PurchaseRequisition>(
    '/finance/procurement/requisitions',
    {
      title: input.title,
      category: input.category,
      description: input.description,
      estimated_cost: input.estimatedCost,
      priority: input.priority,
    }
  );
  return data;
}

/**
 * Update requisition status.
 */
export async function updateRequisitionStatus(
  reqId: string,
  status: 'approved' | 'rejected'
): Promise<PurchaseRequisition> {
  const { data } = await backendApi.patch<PurchaseRequisition>(
    `/finance/procurement/requisitions/${reqId}`,
    { status }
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
  limit = 15
): Promise<PurchaseOrder[]> {
  const { data } = await backendApi.get<PurchaseOrder[]>(
    '/finance/procurement/orders',
    { params: { limit } }
  );
  return data;
}

// ============================================================================
// SUPPLIERS
// ============================================================================

/**
 * Fetch suppliers.
 */
export async function fetchSuppliers(): Promise<Supplier[]> {
  const { data } = await backendApi.get<Supplier[]>(
    '/finance/procurement/suppliers'
  );
  return data;
}
