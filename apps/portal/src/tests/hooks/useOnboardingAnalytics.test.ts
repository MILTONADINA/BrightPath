/**
 * Tests for useOnboardingAnalytics hooks
 *
 * Tests each hook by mocking the analytics API functions
 * and rendering hooks with @testing-library/react + React Query wrapper.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock dependencies
vi.mock('@/lib/api/analytics', () => ({
  getOnboardingFunnelData: vi.fn(),
  trackOnboardingEvent: vi.fn(),
  fetchEngagementMetrics: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user1' },
    profile: { id: 'profile1', tenant_id: 'tenant1' },
    roles: [],
    isLoading: false,
    hasRole: vi.fn(),
    hasAnyRole: vi.fn(),
    hasPermission: vi.fn(),
    getRoleHierarchy: vi.fn(() => 3),
    signUp: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
    session: null,
  }),
}));

import * as analyticsApi from '@/lib/api/analytics';

import {
  useOnboardingFunnelData,
  useTrackOnboardingEvent,
  useEngagementMetrics,
  useActiveUserMetrics,
} from '@/hooks/useOnboardingAnalytics';

const mockedGetFunnel = analyticsApi.getOnboardingFunnelData as ReturnType<typeof vi.fn>;
const mockedTrackEvent = analyticsApi.trackOnboardingEvent as ReturnType<typeof vi.fn>;
const mockedFetchEngagement = analyticsApi.fetchEngagementMetrics as ReturnType<typeof vi.fn>;

function createWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useOnboardingAnalytics hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('useOnboardingFunnelData', () => {
    it('fetches funnel data with tenant context', async () => {
      const funnelData = { steps: [{ name: 'signup', count: 100 }], totalUsers: 100 };
      mockedGetFunnel.mockResolvedValueOnce(funnelData);

      const start = new Date('2025-01-01');
      const end = new Date('2025-12-31');

      const { result } = renderHook(
        () => useOnboardingFunnelData(start, end),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(funnelData);
      expect(mockedGetFunnel).toHaveBeenCalledWith('tenant1', start, end);
    });

    it('works without date parameters', async () => {
      mockedGetFunnel.mockResolvedValueOnce({ steps: [] });

      const { result } = renderHook(
        () => useOnboardingFunnelData(),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockedGetFunnel).toHaveBeenCalledWith('tenant1', undefined, undefined);
    });
  });

  describe('useTrackOnboardingEvent', () => {
    it('returns a function that calls trackOnboardingEvent', async () => {
      mockedTrackEvent.mockResolvedValueOnce(undefined);

      const { result } = renderHook(
        () => useTrackOnboardingEvent(),
        { wrapper: createWrapper() }
      );

      const trackFn = result.current;
      expect(typeof trackFn).toBe('function');

      const started = new Date('2025-06-01');
      const completed = new Date('2025-06-02');
      await trackFn('step_completed', 'school_info', started, completed, { extra: 'data' });

      expect(mockedTrackEvent).toHaveBeenCalledWith(
        'step_completed', 'school_info', started, completed, { extra: 'data' }
      );
    });

    it('can call with minimal parameters', async () => {
      mockedTrackEvent.mockResolvedValueOnce(undefined);

      const { result } = renderHook(
        () => useTrackOnboardingEvent(),
        { wrapper: createWrapper() }
      );

      await result.current('onboarding_completed');
      expect(mockedTrackEvent).toHaveBeenCalledWith(
        'onboarding_completed', undefined, undefined, undefined, undefined
      );
    });
  });

  describe('useEngagementMetrics', () => {
    it('fetches engagement metrics with default 30 days', async () => {
      const metricsData = [{ date: '2025-06-01', active_users: 50 }];
      mockedFetchEngagement.mockResolvedValueOnce(metricsData);

      const { result } = renderHook(
        () => useEngagementMetrics(),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(metricsData);
      expect(mockedFetchEngagement).toHaveBeenCalledWith(30);
    });

    it('fetches with custom days', async () => {
      mockedFetchEngagement.mockResolvedValueOnce([]);

      const { result } = renderHook(
        () => useEngagementMetrics(7),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockedFetchEngagement).toHaveBeenCalledWith(7);
    });
  });

  describe('useActiveUserMetrics', () => {
    it('returns zeros when no engagement data', () => {
      mockedFetchEngagement.mockResolvedValueOnce(undefined);

      const { result } = renderHook(
        () => useActiveUserMetrics(),
        { wrapper: createWrapper() }
      );

      // Before data loads, should return zeros
      expect(result.current).toEqual({ dau: 0, wau: 0, mau: 0 });
    });

    it('returns structure with dau, wau, mau properties', () => {
      // useActiveUserMetrics returns an object with DAU/WAU/MAU
      // When no data is loaded, all values are 0
      mockedFetchEngagement.mockResolvedValue([]);

      const { result } = renderHook(
        () => useActiveUserMetrics(),
        { wrapper: createWrapper() }
      );

      expect(result.current).toHaveProperty('dau');
      expect(result.current).toHaveProperty('wau');
      expect(result.current).toHaveProperty('mau');
      expect(typeof result.current.dau).toBe('number');
      expect(typeof result.current.wau).toBe('number');
      expect(typeof result.current.mau).toBe('number');
    });
  });
});
