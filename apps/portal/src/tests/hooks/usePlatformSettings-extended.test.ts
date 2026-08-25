/**
 * Extended tests for usePlatformSettings hooks
 *
 * Covers mutation hooks and edge cases not covered by the base test:
 * useCreateApiKey, useDeleteApiKey, useToggleApiKey, useSaveChangelogEntry,
 * useDeleteChangelogEntry, usePublishChangelogEntry, useSaveMaintenanceConfig,
 * useBulkAssignHODs, useSaveTenantCRM, useCreateContractOverride,
 * useDeletePlanCatalogItem, useSavePlatformSettingsArrayItem,
 * useDeletePlatformSettingsArrayItem, useSavePlatformSettingsValue
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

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
        plan_tier: 'basic',
        max_students: 500,
        max_staff: 50,
        max_storage_gb: 25,
        max_sms_monthly: 2000,
        max_api_calls_daily: 5000,
      },
    ],
    usage: [
      {
        tenant_id: 't1',
        tenant_name: 'School A',
        plan_tier: 'basic',
        students_used: 600,
        students_limit: 500,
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
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));

import * as platformApi from '@/lib/api/platform';
import {
  useCreateApiKey,
  useDeleteApiKey,
  useToggleApiKey,
  useSaveChangelogEntry,
  useDeleteChangelogEntry,
  usePublishChangelogEntry,
  useSaveMaintenanceConfig,
  useBulkAssignHODs,
  useSaveTenantCRM,
  useCreateContractOverride,
  useDeletePlanCatalogItem,
  useSavePlatformSettingsArrayItem,
  useDeletePlatformSettingsArrayItem,
  useSavePlatformSettingsValue,
  useTenantAnalyticsComparison,
  useTenantCRMData,
  useAllTenantsList,
  useContractOverrides,
  usePlanCatalog,
  usePlanFeatures,
  usePlatformSettingsValue,
  useTenantCountsByLevel,
  useUsageQuotasData,
} from '@/hooks/usePlatformSettings';

function createWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('usePlatformSettings Extended Mutations', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('useCreateApiKey', () => {
    it('refuses to mint a fake platform credential', async () => {
      const { result } = renderHook(() => useCreateApiKey(), { wrapper: createWrapper() });
      await act(async () => {
        await expect(
          result.current.mutateAsync({
            name: 'New Key',
            permissions: ['read', 'write'],
          })
        ).rejects.toThrow('issuance is unavailable');
      });
      expect(platformApi.saveApiKeys).not.toHaveBeenCalled();
    });
  });

  describe('useDeleteApiKey', () => {
    it('refuses to mutate a non-authenticating API-key record', async () => {
      const { result } = renderHook(() => useDeleteApiKey(), { wrapper: createWrapper() });
      await act(async () => {
        await expect(result.current.mutateAsync('k1')).rejects.toThrow('changes are unavailable');
      });
      expect(platformApi.saveApiKeys).not.toHaveBeenCalled();
    });
  });

  describe('useToggleApiKey', () => {
    it('refuses to label a non-authenticating record active', async () => {
      const { result } = renderHook(() => useToggleApiKey(), { wrapper: createWrapper() });
      await act(async () => {
        await expect(result.current.mutateAsync('k1')).rejects.toThrow('changes are unavailable');
      });
      expect(platformApi.saveApiKeys).not.toHaveBeenCalled();
    });
  });

  describe('useSaveChangelogEntry', () => {
    it('refuses to report a new entry persisted without durable CRUD', async () => {
      const { result } = renderHook(() => useSaveChangelogEntry(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.mutate).toBeDefined());

      await act(async () => {
        await expect(
          result.current.mutateAsync({
            id: 'cl-new',
            title: 'v2.0',
            description: 'New features',
            is_published: false,
            published_at: null,
            created_at: '2026-04-01',
          })
        ).rejects.toThrow('Changelog changes are unavailable');
      });
      expect(platformApi.saveChangelogEntries).not.toHaveBeenCalled();
    });

    it('refuses to report an existing entry updated without durable CRUD', async () => {
      const { result } = renderHook(() => useSaveChangelogEntry(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.mutate).toBeDefined());

      await act(async () => {
        await expect(
          result.current.mutateAsync({
            id: 'cl1',
            title: 'v1.0 Updated',
            description: 'Updated desc',
            is_published: false,
            published_at: null,
            created_at: '2026-01-01',
          })
        ).rejects.toThrow('Changelog changes are unavailable');
      });
    });
  });

  describe('useDeleteChangelogEntry', () => {
    it('refuses to report deletion without durable CRUD', async () => {
      const { result } = renderHook(() => useDeleteChangelogEntry(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.mutate).toBeDefined());

      await act(async () => {
        await expect(result.current.mutateAsync('cl1')).rejects.toThrow(
          'Changelog changes are unavailable'
        );
      });
    });
  });

  describe('usePublishChangelogEntry', () => {
    it('refuses to report publication without a durable endpoint', async () => {
      const { result } = renderHook(() => usePublishChangelogEntry(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.mutate).toBeDefined());

      await act(async () => {
        await expect(result.current.mutateAsync('cl1')).rejects.toThrow(
          'Changelog changes are unavailable'
        );
      });
    });
  });

  describe('useSaveMaintenanceConfig', () => {
    it('should save maintenance config with enabled=true', async () => {
      const { result } = renderHook(() => useSaveMaintenanceConfig(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate({
          enabled: true,
          message: 'Maintenance in progress',
          scheduled_start: null,
          scheduled_end: null,
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(platformApi.saveMaintenanceConfig).toHaveBeenCalled();
    });

    it('should save maintenance config with enabled=false', async () => {
      const { result } = renderHook(() => useSaveMaintenanceConfig(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate({
          enabled: false,
          message: '',
          scheduled_start: null,
          scheduled_end: null,
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useBulkAssignHODs', () => {
    it('should assign HODs to departments', async () => {
      const { result } = renderHook(() => useBulkAssignHODs(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate([
          { hodId: 'hod1', departmentId: 'dept1' },
          { hodId: 'hod2', departmentId: 'dept2' },
        ]);
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(platformApi.assignHodToDepartment).toHaveBeenCalledTimes(2);
    });

    it('should report partial failures', async () => {
      vi.mocked(platformApi.assignHodToDepartment)
        .mockResolvedValueOnce({ success: true })
        .mockResolvedValueOnce({ success: false } as any);

      const { result } = renderHook(() => useBulkAssignHODs(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate([
          { hodId: 'hod1', departmentId: 'dept1' },
          { hodId: 'hod2', departmentId: 'dept2' },
        ]);
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useSaveTenantCRM', () => {
    it('should save CRM data', async () => {
      const { result } = renderHook(() => useSaveTenantCRM(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate({ id: 't1', name: 'Updated School' } as any);
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useCreateContractOverride', () => {
    it('should create override', async () => {
      const { result } = renderHook(() => useCreateContractOverride(), {
        wrapper: createWrapper(),
      });

      await act(async () => {
        result.current.mutate({
          tenant_id: 't1',
          feature_key: 'sms_limit',
          is_enabled: true,
          override_value: 500,
          reason: 'Enterprise deal',
          expires_at: null,
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(platformApi.createContractOverride).toHaveBeenCalled();
    });
  });

  describe('useDeletePlanCatalogItem', () => {
    it('should delete plan', async () => {
      const { result } = renderHook(() => useDeletePlanCatalogItem(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate('plan1');
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(platformApi.deletePlanCatalogItem).toHaveBeenCalledWith('plan1');
    });
  });

  describe('useSavePlatformSettingsArrayItem', () => {
    it('should save array item', async () => {
      const { result } = renderHook(() => useSavePlatformSettingsArrayItem(), {
        wrapper: createWrapper(),
      });

      await act(async () => {
        result.current.mutate({
          key: 'webhooks',
          existingItems: [],
          item: { id: 'wh1', url: 'https://example.com/hook' },
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(platformApi.updatePlatformSettingsArray).toHaveBeenCalled();
    });
  });

  describe('useDeletePlatformSettingsArrayItem', () => {
    it('should delete array item', async () => {
      const { result } = renderHook(() => useDeletePlatformSettingsArrayItem(), {
        wrapper: createWrapper(),
      });

      await act(async () => {
        result.current.mutate({
          key: 'webhooks',
          existingItems: [{ id: 'wh1', url: 'https://example.com' }],
          itemId: 'wh1',
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(platformApi.deletePlatformSettingsArrayItem).toHaveBeenCalled();
    });
  });

  describe('useSavePlatformSettingsValue', () => {
    it('should save settings value', async () => {
      const { result } = renderHook(() => useSavePlatformSettingsValue(), {
        wrapper: createWrapper(),
      });

      await act(async () => {
        result.current.mutate({ key: 'branding', value: { logo: 'url' } });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  // Dynamic import query hooks
  describe('useTenantAnalyticsComparison', () => {
    it('should fetch analytics', async () => {
      const { result } = renderHook(() => useTenantAnalyticsComparison(), {
        wrapper: createWrapper(),
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual({ tenants: [] });
    });
  });

  describe('useTenantCRMData', () => {
    it('should fetch CRM data', async () => {
      const { result } = renderHook(() => useTenantCRMData(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useAllTenantsList', () => {
    it('should fetch all tenants', async () => {
      const { result } = renderHook(() => useAllTenantsList(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useContractOverrides', () => {
    it('should fetch overrides for tenant', async () => {
      const { result } = renderHook(() => useContractOverrides('t1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('usePlanCatalog', () => {
    it('should fetch plan catalog', async () => {
      const { result } = renderHook(() => usePlanCatalog(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('usePlanFeatures', () => {
    it('should fetch plan features', async () => {
      const { result } = renderHook(() => usePlanFeatures(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('usePlatformSettingsValue', () => {
    it('should fetch settings value by key', async () => {
      const { result } = renderHook(() => usePlatformSettingsValue('webhooks'), {
        wrapper: createWrapper(),
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTenantCountsByLevel', () => {
    it('should fetch tenant counts', async () => {
      const { result } = renderHook(() => useTenantCountsByLevel(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useUsageQuotasData', () => {
    it('should fetch plan quotas and tenant usage from the real export', async () => {
      const { result } = renderHook(() => useUsageQuotasData(), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(platformApi.fetchUsageQuotasData).toHaveBeenCalled();
      expect(result.current.data!.quotas[0].plan_tier).toBe('basic');
      expect(result.current.data!.usage[0].students_used).toBe(600);
    });
  });
});
