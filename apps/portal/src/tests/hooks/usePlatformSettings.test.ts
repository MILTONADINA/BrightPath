/**
 * Tests for usePlatformSettings hooks
 *
 * Tests API keys, changelog, maintenance, HOD audit, CRM, and plan catalog hooks.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// ---------- mocks ----------

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user1', tenant_id: 'tenant1', school_id: 'school1' },
    user: { id: 'user1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

// Use inline factory to avoid "Cannot access before initialization" with vi.mock hoisting
vi.mock('@/lib/api/platform', () => ({
  fetchApiKeys: vi
    .fn()
    .mockResolvedValue([
      {
        id: 'k1',
        name: 'Test Key',
        key_prefix: 'bp_1234...',
        permissions: ['read'],
        is_active: true,
        usage_count: 0,
        created_at: '2026-01-01',
        last_used_at: null,
        expires_at: null,
        authenticates_requests: false,
      },
    ]),
  saveApiKeys: vi.fn().mockResolvedValue(undefined),
  fetchChangelogEntries: vi
    .fn()
    .mockResolvedValue([
      {
        id: 'cl1',
        title: 'v1.0',
        description: 'Initial',
        is_published: false,
        published_at: null,
        created_at: '2026-01-01',
      },
    ]),
  saveChangelogEntries: vi.fn().mockResolvedValue(undefined),
  fetchMaintenanceConfig: vi
    .fn()
    .mockResolvedValue({ enabled: false, message: '', scheduled_start: null, scheduled_end: null }),
  saveMaintenanceConfig: vi.fn().mockResolvedValue(undefined),
  fetchOrphanedHODs: vi.fn().mockResolvedValue([{ id: 'hod1', name: 'Dr. Smith' }]),
  fetchDepartmentsForAudit: vi.fn().mockResolvedValue([{ id: 'dept1', name: 'Science' }]),
  assignHodToDepartment: vi.fn().mockResolvedValue({ success: true }),
  fetchTenantAnalyticsComparison: vi.fn().mockResolvedValue({ tenants: [] }),
  fetchTenantCRMData: vi.fn().mockResolvedValue([{ id: 't1', name: 'School A' }]),
  saveTenantCRMData: vi.fn().mockResolvedValue(undefined),
  fetchAllTenantsList: vi.fn().mockResolvedValue([{ id: 't1', name: 'School A' }]),
  fetchContractOverrides: vi.fn().mockResolvedValue([]),
  createContractOverride: vi.fn().mockResolvedValue(undefined),
  fetchPlanCatalog: vi.fn().mockResolvedValue([{ id: 'plan1', name: 'Basic' }]),
  fetchPlanFeatures: vi.fn().mockResolvedValue([{ key: 'sms', label: 'SMS' }]),
  deletePlanCatalogItem: vi.fn().mockResolvedValue(undefined),
  fetchPlatformSettingsValue: vi.fn().mockResolvedValue({ webhooks: [] }),
  updatePlatformSettingsArray: vi.fn().mockResolvedValue(undefined),
  deletePlatformSettingsArrayItem: vi.fn().mockResolvedValue(undefined),
  savePlatformSettingsValue: vi.fn().mockResolvedValue(undefined),
  fetchTenantCountsByLevel: vi.fn().mockResolvedValue({ primary: 5, secondary: 3 }),
  fetchUsageQuotasData: vi.fn().mockResolvedValue({
    quotas: [
      {
        plan_tier: 'starter',
        max_students: 100,
        max_staff: 10,
        max_storage_gb: 5,
        max_sms_monthly: 500,
        max_api_calls_daily: 1000,
      },
    ],
    usage: [
      {
        tenant_id: 't1',
        tenant_name: 'School A',
        plan_tier: 'starter',
        students_used: 120,
        students_limit: 100,
        staff_used: 0,
        staff_limit: 0,
        storage_used_gb: 0,
        storage_limit_gb: 0,
        sms_used: 0,
        sms_limit: 0,
      },
    ],
  }),
}));

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
  }),
}));

import * as platformApi from '@/lib/api/platform';

import {
  useApiKeys,
  useCreateApiKey,
  useDeleteApiKey,
  useToggleApiKey,
  useChangelogEntries,
  useSaveChangelogEntry,
  useDeleteChangelogEntry,
  usePublishChangelogEntry,
  useMaintenanceConfig,
  useSaveMaintenanceConfig,
  useOrphanedHODs,
  useDepartmentsForAudit,
  useBulkAssignHODs,
  useTenantAnalyticsComparison,
  useTenantCRMData,
  useSaveTenantCRM,
  useAllTenantsList,
  useContractOverrides,
  useCreateContractOverride,
  usePlanCatalog,
  usePlanFeatures,
  useDeletePlanCatalogItem,
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
  useTenantCountsByLevel,
  useUsageQuotasData,
} from '@/hooks/usePlatformSettings';

// ---------- helper ----------

function createWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

// ---------- tests ----------

describe('usePlatformSettings hooks', () => {
  beforeEach(() => vi.clearAllMocks());

  // Queries
  it('useApiKeys fetches API keys', async () => {
    const { result } = renderHook(() => useApiKeys(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
    expect(result.current.data![0].name).toBe('Test Key');
  });

  it('useChangelogEntries fetches entries', async () => {
    const { result } = renderHook(() => useChangelogEntries(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data![0].title).toBe('v1.0');
  });

  it('useMaintenanceConfig fetches config', async () => {
    const { result } = renderHook(() => useMaintenanceConfig(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data!.enabled).toBe(false);
  });

  it('useOrphanedHODs fetches orphaned HODs', async () => {
    const { result } = renderHook(() => useOrphanedHODs(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
  });

  it('useDepartmentsForAudit fetches departments', async () => {
    const { result } = renderHook(() => useDepartmentsForAudit(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data![0].name).toBe('Science');
  });

  it('useTenantAnalyticsComparison fetches analytics', async () => {
    const { result } = renderHook(() => useTenantAnalyticsComparison(), {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveProperty('tenants');
  });

  it('useTenantCRMData reads the tenant_crm settings array', async () => {
    // CRM now persists under the `tenant_crm` platform-settings key (the old
    // fetchTenantCRMData existed only as a mock and errored at runtime).
    vi.mocked(platformApi.fetchPlatformSettingsValue).mockResolvedValueOnce([
      { id: 't1', tenant_id: 'tn1', tenant_name: 'School A', status: 'lead', tags: [], notes: [] },
    ] as never);
    const { result } = renderHook(() => useTenantCRMData(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
    expect(platformApi.fetchPlatformSettingsValue).toHaveBeenCalledWith('tenant_crm');
  });

  it('useAllTenantsList fetches tenants', async () => {
    const { result } = renderHook(() => useAllTenantsList(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toHaveLength(1);
  });

  it('useContractOverrides fetches overrides', async () => {
    const { result } = renderHook(() => useContractOverrides('t1'), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([]);
  });

  it('usePlanCatalog fetches plans', async () => {
    const { result } = renderHook(() => usePlanCatalog(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data![0].name).toBe('Basic');
  });

  it('usePlanFeatures fetches features', async () => {
    const { result } = renderHook(() => usePlanFeatures(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data![0].key).toBe('sms');
  });

  it('usePlatformSettingsValue fetches value by key', async () => {
    const { result } = renderHook(() => usePlatformSettingsValue('webhooks'), {
      wrapper: createWrapper(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ webhooks: [] });
  });

  it('useTenantCountsByLevel fetches counts', async () => {
    const { result } = renderHook(() => useTenantCountsByLevel(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ primary: 5, secondary: 3 });
  });

  it('useUsageQuotasData fetches quotas and tenant usage', async () => {
    const { result } = renderHook(() => useUsageQuotasData(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(platformApi.fetchUsageQuotasData).toHaveBeenCalled();
    expect(result.current.data!.quotas[0].plan_tier).toBe('starter');
    expect(result.current.data!.usage[0].students_used).toBe(120);
    expect(result.current.data!.usage[0].students_limit).toBe(100);
  });

  // Guard: the hook dynamically imports `fetchUsageQuotasData` from the real
  // barrel. If that export is removed/renamed (the original defect), the mock
  // above would mask it — so assert the real module genuinely exports it.
  it('@/lib/api/platform really exports fetchUsageQuotasData', async () => {
    const actual = await vi.importActual<typeof import('@/lib/api/platform')>('@/lib/api/platform');
    expect(typeof actual.fetchUsageQuotasData).toBe('function');
  });

  // Mutations
  it('useCreateApiKey refuses to mint a non-authenticating credential', async () => {
    const { result } = renderHook(() => useCreateApiKey(), { wrapper: createWrapper() });
    await expect(
      result.current.mutateAsync({ name: 'New Key', permissions: ['read'] })
    ).rejects.toThrow('issuance is unavailable');
    expect(platformApi.saveApiKeys).not.toHaveBeenCalled();
  });

  it('useDeleteApiKey refuses a misleading key mutation', async () => {
    const { result } = renderHook(() => useDeleteApiKey(), { wrapper: createWrapper() });
    await expect(result.current.mutateAsync('k1')).rejects.toThrow('changes are unavailable');
    expect(platformApi.saveApiKeys).not.toHaveBeenCalled();
  });

  it('useToggleApiKey refuses a misleading active state', async () => {
    const { result } = renderHook(() => useToggleApiKey(), { wrapper: createWrapper() });
    await expect(result.current.mutateAsync('k1')).rejects.toThrow('changes are unavailable');
    expect(platformApi.saveApiKeys).not.toHaveBeenCalled();
  });

  it('useSaveChangelogEntry refuses a successful no-op', async () => {
    const { result } = renderHook(() => useSaveChangelogEntry(), { wrapper: createWrapper() });
    await expect(
      result.current.mutateAsync({
        id: 'cl2',
        title: 'v2.0',
        description: 'New',
        is_published: false,
        published_at: null,
        created_at: '2026-04-01',
      } as never)
    ).rejects.toThrow('Changelog changes are unavailable');
    expect(platformApi.saveChangelogEntries).not.toHaveBeenCalled();
  });

  it('useDeleteChangelogEntry refuses a successful no-op', async () => {
    const { result } = renderHook(() => useDeleteChangelogEntry(), { wrapper: createWrapper() });
    await expect(result.current.mutateAsync('cl1')).rejects.toThrow(
      'Changelog changes are unavailable'
    );
    expect(platformApi.saveChangelogEntries).not.toHaveBeenCalled();
  });

  it('usePublishChangelogEntry refuses a successful no-op', async () => {
    const { result } = renderHook(() => usePublishChangelogEntry(), { wrapper: createWrapper() });
    await expect(result.current.mutateAsync('cl1')).rejects.toThrow(
      'Changelog changes are unavailable'
    );
    expect(platformApi.saveChangelogEntries).not.toHaveBeenCalled();
  });

  it('useSaveMaintenanceConfig saves config', async () => {
    const { result } = renderHook(() => useSaveMaintenanceConfig(), { wrapper: createWrapper() });
    await result.current.mutateAsync({
      enabled: true,
      message: 'Down for maintenance',
      scheduled_start: null,
      scheduled_end: null,
    } as never);
    expect(platformApi.saveMaintenanceConfig).toHaveBeenCalled();
  });

  it('useBulkAssignHODs assigns HODs', async () => {
    const { result } = renderHook(() => useBulkAssignHODs(), { wrapper: createWrapper() });
    const results = await result.current.mutateAsync([{ hodId: 'hod1', departmentId: 'dept1' }]);
    expect(results).toHaveLength(1);
    expect(results[0]).toHaveProperty('success', true);
  });

  it('useSaveTenantCRM upserts into the tenant_crm settings array', async () => {
    const { result } = renderHook(() => useSaveTenantCRM(), { wrapper: createWrapper() });
    await result.current.mutateAsync({
      id: 't1',
      tenant_id: 'tn1',
      tenant_name: 'School A',
      status: 'lead',
      tags: [],
      notes: [],
    } as never);
    expect(platformApi.updatePlatformSettingsArray).toHaveBeenCalledWith(
      'tenant_crm',
      expect.any(Array),
      expect.objectContaining({ id: 't1' })
    );
  });

  it('useCreateContractOverride creates override', async () => {
    const { result } = renderHook(() => useCreateContractOverride(), { wrapper: createWrapper() });
    await result.current.mutateAsync({
      tenant_id: 't1',
      feature_key: 'sms',
      is_enabled: true,
      override_value: 1000,
      reason: 'VIP',
      expires_at: null,
    });
    expect(platformApi.createContractOverride).toHaveBeenCalled();
  });

  it('useDeletePlanCatalogItem deletes plan', async () => {
    const { result } = renderHook(() => useDeletePlanCatalogItem(), { wrapper: createWrapper() });
    await result.current.mutateAsync('plan1');
    expect(platformApi.deletePlanCatalogItem).toHaveBeenCalled();
  });

  it('useSavePlatformSettingsValue saves value', async () => {
    const { result } = renderHook(() => useSavePlatformSettingsValue(), {
      wrapper: createWrapper(),
    });
    await result.current.mutateAsync({ key: 'webhooks', value: [{ url: 'https://test.com' }] });
    expect(platformApi.savePlatformSettingsValue).toHaveBeenCalled();
  });
});
