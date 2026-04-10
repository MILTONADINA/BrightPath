/**
 * Tests for usePlanFeatures hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchPlanInstance = vi.fn();
const mockFetchTenantFeatureOverrides = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  fetchPlanInstance: (...args: unknown[]) => mockFetchPlanInstance(...args),
  fetchTenantFeatureOverrides: (...args: unknown[]) => mockFetchTenantFeatureOverrides(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user-1', tenant_id: 'tenant-1' },
    user: { id: 'user-1' },
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { usePlanFeatures } from '@/hooks/usePlanFeatures';

describe('usePlanFeatures', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  const planInstanceWithFeatures = {
    id: 'plan-instance-1',
    tenant_id: 'tenant-1',
    template_snapshot: {
      features: { advanced_reports: true, sms_alerts: false, multi_campus: true },
      parameters: { max_students: 500, max_staff: 50 },
    },
  };

  it('fetches plan instance and overrides for the tenant', async () => {
    mockFetchPlanInstance.mockResolvedValue(planInstanceWithFeatures);
    mockFetchTenantFeatureOverrides.mockResolvedValue([]);

    const { result } = renderHook(() => usePlanFeatures(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockFetchPlanInstance).toHaveBeenCalledWith('tenant-1');
    expect(mockFetchTenantFeatureOverrides).toHaveBeenCalledWith('tenant-1');
    expect(result.current.planInstance).toEqual(planInstanceWithFeatures);
  });

  it('hasFeature returns true for enabled features', async () => {
    mockFetchPlanInstance.mockResolvedValue(planInstanceWithFeatures);
    mockFetchTenantFeatureOverrides.mockResolvedValue([]);

    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.hasFeature('advanced_reports')).toBe(true);
    expect(result.current.hasFeature('multi_campus')).toBe(true);
  });

  it('hasFeature returns false for disabled features', async () => {
    mockFetchPlanInstance.mockResolvedValue(planInstanceWithFeatures);
    mockFetchTenantFeatureOverrides.mockResolvedValue([]);

    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.hasFeature('sms_alerts')).toBe(false);
    expect(result.current.hasFeature('nonexistent_feature')).toBe(false);
  });

  it('getParameter returns the numeric value for a parameter key', async () => {
    mockFetchPlanInstance.mockResolvedValue(planInstanceWithFeatures);
    mockFetchTenantFeatureOverrides.mockResolvedValue([]);

    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.getParameter('max_students')).toBe(500);
    expect(result.current.getParameter('max_staff')).toBe(50);
    expect(result.current.getParameter('nonexistent')).toBe(0);
  });

  it('isWithinLimit returns true when usage is below the limit', async () => {
    mockFetchPlanInstance.mockResolvedValue(planInstanceWithFeatures);
    mockFetchTenantFeatureOverrides.mockResolvedValue([]);

    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.isWithinLimit('max_students', 450)).toBe(true);
    expect(result.current.isWithinLimit('max_students', 500)).toBe(false);
  });

  it('isWithinLimit returns true when no limit is set (unlimited)', async () => {
    mockFetchPlanInstance.mockResolvedValue({
      ...planInstanceWithFeatures,
      template_snapshot: { features: {}, parameters: {} },
    });
    mockFetchTenantFeatureOverrides.mockResolvedValue([]);

    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.isWithinLimit('max_students', 99999)).toBe(true);
  });

  it('canPerformAction returns allowed=true when within limit', async () => {
    mockFetchPlanInstance.mockResolvedValue(planInstanceWithFeatures);
    mockFetchTenantFeatureOverrides.mockResolvedValue([]);

    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const check = result.current.canPerformAction('max_students', 499);
    expect(check.allowed).toBe(true);
    expect(check.reason).toBeUndefined();
  });

  it('canPerformAction returns allowed=false with reason when at limit', async () => {
    mockFetchPlanInstance.mockResolvedValue(planInstanceWithFeatures);
    mockFetchTenantFeatureOverrides.mockResolvedValue([]);

    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const check = result.current.canPerformAction('max_students', 500);
    expect(check.allowed).toBe(false);
    expect(check.reason).toContain('max students');
    expect(check.reason).toContain('500');
  });

  it('applies overrides — an override can enable a disabled feature', async () => {
    mockFetchPlanInstance.mockResolvedValue(planInstanceWithFeatures);
    mockFetchTenantFeatureOverrides.mockResolvedValue([
      { feature_key: 'sms_alerts', enabled: true, parameter_value: null },
    ]);

    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.hasFeature('sms_alerts')).toBe(true);
  });

  it('applies overrides — an override can disable an enabled feature', async () => {
    mockFetchPlanInstance.mockResolvedValue(planInstanceWithFeatures);
    mockFetchTenantFeatureOverrides.mockResolvedValue([
      { feature_key: 'advanced_reports', enabled: false, parameter_value: null },
    ]);

    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.hasFeature('advanced_reports')).toBe(false);
  });

  it('returns empty effectiveFeatures and parameters when plan is null', async () => {
    mockFetchPlanInstance.mockResolvedValue(null);
    mockFetchTenantFeatureOverrides.mockResolvedValue([]);

    const { result } = renderHook(() => usePlanFeatures(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.effectiveFeatures).toEqual({});
    expect(result.current.effectiveParameters).toEqual({});
  });
});
