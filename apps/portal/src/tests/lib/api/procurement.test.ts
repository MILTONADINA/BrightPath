/**
 * Tests for lib/api/procurement.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

import {
  fetchProcurementStats,
  fetchRequisitions,
  createRequisition,
  updateRequisitionStatus,
  fetchPurchaseOrders,
  fetchSuppliers,
} from '@/lib/api/procurement';

describe('api/procurement', () => {
  const REQUEST_ID = '11111111-1111-4111-8111-111111111111';
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
  });

  // ---- fetchProcurementStats ----

  it('fetchProcurementStats calls GET /finance/procurement/stats', async () => {
    mockGet.mockResolvedValue({
      data: {
        pendingRequisitions: 5,
        approvedRequisitions: 12,
        activePOs: 3,
        suppliers: 8,
      },
    });
    const result = await fetchProcurementStats('tenant-uuid');
    expect(mockGet).toHaveBeenCalledWith('/finance/procurement/stats');
    expect(result.pendingRequisitions).toBe(5);
    expect(result.approvedRequisitions).toBe(12);
    expect(result.activePOs).toBe(3);
    expect(result.suppliers).toBe(8);
  });

  // ---- fetchRequisitions ----

  it('fetchRequisitions calls GET /finance/procurement/requisitions with default limit 20', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 'r1',
            tenant_id: 't1',
            title: 'Lab Equipment',
            category: 'science',
            estimated_cost: '15000.00',
            priority: 'high',
            status: 'pending',
            created_at: '2026-01-10',
          },
        ],
        meta: { total: 1, limit: 20, hasMore: false, nextCursor: null },
      },
    });
    const result = await fetchRequisitions('tenant-uuid');
    expect(mockGet).toHaveBeenCalledWith('/finance/procurement/requisitions', {
      params: { limit: 20 },
    });
    expect(result.data[0].title).toBe('Lab Equipment');
    expect(result.data[0].status).toBe('pending');
    expect(result.meta.total).toBe(1);
  });

  it('fetchRequisitions respects custom limit and never leaks tenant into limit', async () => {
    mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, limit: 5, hasMore: false, nextCursor: null } } });
    await fetchRequisitions('tenant-uuid', 5);
    expect(mockGet).toHaveBeenCalledWith('/finance/procurement/requisitions', {
      params: { limit: 5 },
    });
    // Regression: before the leading _tenantId param, the tenant UUID bound to
    // `limit`, so the real limit (5) was dropped and limit became a UUID string.
    const [, opts] = mockGet.mock.calls[0] as [
      string,
      { params: { limit: number } },
    ];
    expect(opts.params.limit).toBe(5);
  });

  // ---- createRequisition ----

  it('createRequisition posts to /finance/procurement/requisitions with transformed fields', async () => {
    mockPost.mockResolvedValue({
      data: {
        id: 'new-req',
        tenant_id: 't1',
        title: 'Classroom Chairs',
        category: 'furniture',
        estimated_cost: '8000.00',
        priority: 'normal',
        status: 'pending',
        created_at: '2026-01-15',
      },
    });
    // Hook signature: createRequisition(profile.tenant_id, input)
    const result = await createRequisition(
      '11111111-2222-3333-4444-555555555555',
      {
        clientRequestId: REQUEST_ID,
        title: 'Classroom Chairs',
        category: 'furniture',
        description: '20 plastic chairs for Grade 3',
        estimatedCost: '8000',
        priority: 'normal',
      },
    );
    expect(mockPost).toHaveBeenCalledWith('/finance/procurement/requisitions', {
      client_request_id: REQUEST_ID,
      title: 'Classroom Chairs',
      category: 'furniture',
      description: '20 plastic chairs for Grade 3',
      estimated_cost: '8000.00',
      priority: 'normal',
    });
    // Regression guard: before the leading _tenantId param, the tenant UUID was
    // bound to `input`, so every field came out undefined (guaranteed 400).
    const [, body] = mockPost.mock.calls[0] as [
      string,
      Record<string, unknown>,
    ];
    expect(body.title).toBe('Classroom Chairs');
    expect(body.estimated_cost).toBe('8000.00');
    for (const v of Object.values(body)) {
      expect(v).not.toBe('11111111-2222-3333-4444-555555555555');
    }
    expect(result.id).toBe('new-req');
  });

  it('createRequisition maps estimatedCost to estimated_cost', async () => {
    mockPost.mockResolvedValue({
      data: {
        id: 'r2',
        tenant_id: 't1',
        title: 'Books',
        estimated_cost: '3000.00',
        priority: 'low',
        status: 'pending',
        created_at: '2026-01-16',
      },
    });
    await createRequisition('tenant-uuid', {
      clientRequestId: REQUEST_ID,
      title: 'Books',
      category: 'stationery',
      estimatedCost: '3000',
      priority: 'low',
    });
    const callBody = mockPost.mock.calls[0][1];
    expect(callBody).toHaveProperty('estimated_cost', '3000.00');
    expect(callBody).not.toHaveProperty('estimatedCost');
  });

  it('forwards an explicit school discriminator for a multi-school role', async () => {
    await createRequisition('tenant-uuid', {
      clientRequestId: REQUEST_ID,
      organizationId: '11111111-1111-4111-8111-111111111111',
      title: 'Books',
      category: 'supplies',
      estimatedCost: '12.34',
      priority: 'normal',
    });
    expect(mockPost.mock.calls[0][1]).toMatchObject({
      organization_id: '11111111-1111-4111-8111-111111111111',
      estimated_cost: '12.34',
    });
  });

  // ---- updateRequisitionStatus ----

  it('updateRequisitionStatus patches /finance/procurement/requisitions/:id with approved', async () => {
    mockPatch.mockResolvedValue({
      data: {
        id: 'r1',
        status: 'approved',
        title: 'Lab Equipment',
        estimated_cost: '15000.00',
        priority: 'high',
        tenant_id: 't1',
        created_at: '2026-01-10',
      },
    });
    const result = await updateRequisitionStatus('r1', 'approved');
    expect(mockPatch).toHaveBeenCalledWith(
      '/finance/procurement/requisitions/r1',
      {
        status: 'approved',
      },
    );
    expect(result.status).toBe('approved');
  });

  it('updateRequisitionStatus supports rejected status', async () => {
    mockPatch.mockResolvedValue({
      data: {
        id: 'r2',
        status: 'rejected',
        title: 'Chairs',
        estimated_cost: '8000.00',
        priority: 'normal',
        tenant_id: 't1',
        created_at: '2026-01-15',
      },
    });
    const result = await updateRequisitionStatus('r2', 'rejected');
    expect(mockPatch).toHaveBeenCalledWith(
      '/finance/procurement/requisitions/r2',
      {
        status: 'rejected',
      },
    );
    expect(result.status).toBe('rejected');
  });

  // ---- fetchPurchaseOrders ----

  it('fetchPurchaseOrders calls GET /finance/procurement/orders with default limit 15', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'po1',
          tenant_id: 't1',
          po_number: 'PO-2026-001',
          total_amount: '50000.00',
          status: 'processing',
          order_date: '2026-01-12',
          suppliers: { name: 'ABC Supplies' },
        },
      ],
    });
    const result = await fetchPurchaseOrders('tenant-uuid');
    expect(mockGet).toHaveBeenCalledWith('/finance/procurement/orders', {
      params: { limit: 15 },
    });
    expect(result[0].po_number).toBe('PO-2026-001');
    expect(result[0].suppliers?.name).toBe('ABC Supplies');
  });

  it('fetchPurchaseOrders respects custom limit', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchPurchaseOrders('tenant-uuid', 5);
    expect(mockGet).toHaveBeenCalledWith('/finance/procurement/orders', {
      params: { limit: 5 },
    });
  });

  // ---- fetchSuppliers ----

  it('fetchSuppliers calls GET /finance/procurement/suppliers', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'sup1',
          tenant_id: 't1',
          name: 'ABC Supplies',
          category: 'general',
          contact_email: 'abc@supplies.ke',
          is_active: true,
          rating: 4.5,
        },
        {
          id: 'sup2',
          tenant_id: 't1',
          name: 'XYZ Stationery',
          category: 'stationery',
          contact_email: null,
          is_active: true,
          rating: null,
        },
      ],
    });
    const result = await fetchSuppliers('tenant-uuid');
    expect(mockGet).toHaveBeenCalledWith('/finance/procurement/suppliers');
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('ABC Supplies');
    expect(result[1].rating).toBeNull();
  });

  it('fetchSuppliers returns empty array when no suppliers', async () => {
    mockGet.mockResolvedValue({ data: [] });
    const result = await fetchSuppliers('tenant-uuid');
    expect(result).toEqual([]);
  });
});
