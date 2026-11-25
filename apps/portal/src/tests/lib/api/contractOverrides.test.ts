/**
 * Tests for lib/api/contractOverrides.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

import {
  fetchTenantsForAdmin,
  fetchContractOverrides,
  createContractOverride,
  updateContractOverride,
  deleteContractOverride,
} from '@/lib/api/contractOverrides';

const sampleOverride = {
  id: 'co1',
  tenant_id: 't1',
  feature_key: 'max_students',
  override_value: 500,
  is_enabled: true,
  reason: 'Special pricing',
  created_by: 'admin1',
  expires_at: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('api/contractOverrides', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
    mockDelete.mockResolvedValue({});
  });

  // ---- Tenants ----

  it('fetchTenantsForAdmin calls GET /platform/tenants', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          { id: 't1', name: 'School A' },
          { id: 't2', name: 'School B' },
        ],
        meta: { total: 2, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await fetchTenantsForAdmin();
    expect(mockGet).toHaveBeenCalledWith('/platform/tenants', {
      params: { limit: 100 },
    });
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('School A');
  });

  it('fetchTenantsForAdmin returns empty array when no tenants', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      },
    });
    const result = await fetchTenantsForAdmin();
    expect(result).toEqual([]);
  });

  // ---- Contract Overrides ----

  it('fetchContractOverrides calls GET /admin/contract-overrides with tenantId param', async () => {
    mockGet.mockResolvedValue({ data: [sampleOverride] });
    const result = await fetchContractOverrides('t1');
    expect(mockGet).toHaveBeenCalledWith('/admin/contract-overrides', {
      params: { tenantId: 't1' },
    });
    expect(result).toHaveLength(1);
    expect(result[0].feature_key).toBe('max_students');
    expect(result[0].override_value).toBe(500);
  });

  it('createContractOverride calls POST /admin/contract-overrides', async () => {
    mockPost.mockResolvedValue({ data: sampleOverride });
    const result = await createContractOverride({
      tenant_id: 't1',
      feature_key: 'max_students',
      is_enabled: true,
      override_value: 500,
      reason: 'Special pricing',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/admin/contract-overrides',
      expect.objectContaining({
        tenant_id: 't1',
        feature_key: 'max_students',
        is_enabled: true,
      })
    );
    expect(result.id).toBe('co1');
  });

  it('updateContractOverride calls PATCH /admin/contract-overrides/:id', async () => {
    const updated = { ...sampleOverride, override_value: 750 };
    mockPatch.mockResolvedValue({ data: updated });
    const result = await updateContractOverride('co1', sampleOverride.tenant_id, {
      override_value: 750,
    });
    // The backend route is tenant-predicated: the patch must name the tenant on
    // the override row being edited, or it answers 400/404 instead of updating.
    expect(mockPatch).toHaveBeenCalledWith(
      '/admin/contract-overrides/co1',
      { override_value: 750 },
      { params: { tenantId: 't1' } }
    );
    expect(result.override_value).toBe(750);
  });

  it('updateContractOverride can disable an override', async () => {
    mockPatch.mockResolvedValue({ data: { ...sampleOverride, is_enabled: false } });
    const result = await updateContractOverride('co1', sampleOverride.tenant_id, {
      is_enabled: false,
    });
    expect(mockPatch).toHaveBeenCalledWith(
      '/admin/contract-overrides/co1',
      { is_enabled: false },
      { params: { tenantId: 't1' } }
    );
    expect(result.is_enabled).toBe(false);
  });

  it('deleteContractOverride calls DELETE /admin/contract-overrides/:id', async () => {
    await deleteContractOverride('co1', sampleOverride.tenant_id);
    expect(mockDelete).toHaveBeenCalledWith('/admin/contract-overrides/co1', {
      params: { tenantId: 't1' },
    });
  });
});
