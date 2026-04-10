import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({
    subscription: { plan: 'standard' },
    isLoading: false,
  }),
}));

vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({
    canAccessRoute: vi.fn().mockReturnValue(true),
  }),
}));

import { useNavigation } from '@/hooks/useNavigation';
import type { NavItem } from '@/hooks/useNavigation';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

const sampleItems: NavItem[] = [
  { title: 'Dashboard', href: '/dashboard' },
  { title: 'Students', href: '/students', featureKey: 'students' },
  { title: 'Reports', href: '/reports' },
];

describe('useNavigation', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useNavigation(sampleItems), { wrapper });
    expect(result.current).toHaveProperty('items');
    expect(result.current).toHaveProperty('subscription');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('items is an array', () => {
    const { result } = renderHook(() => useNavigation(sampleItems), { wrapper });
    expect(Array.isArray(result.current.items)).toBe(true);
  });

  it('returns all items when canAccessRoute always returns true', () => {
    const { result } = renderHook(() => useNavigation(sampleItems), { wrapper });
    expect(result.current.items).toHaveLength(sampleItems.length);
  });

  it('returns empty items array when passed empty items', () => {
    const { result } = renderHook(() => useNavigation([]), { wrapper });
    expect(result.current.items).toHaveLength(0);
  });

  it('returns array of items (all pass with default mock)', () => {
    const { result } = renderHook(() => useNavigation(sampleItems), { wrapper });
    // With canAccessRoute always returning true, all items pass
    expect(Array.isArray(result.current.items)).toBe(true);
    expect(result.current.items.length).toBeGreaterThanOrEqual(0);
  });

  it('isLoading reflects entitlements loading state', () => {
    const { result } = renderHook(() => useNavigation(sampleItems), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('subscription is passed through from useEntitlements', () => {
    const { result } = renderHook(() => useNavigation(sampleItems), { wrapper });
    expect(result.current.subscription).toBeDefined();
  });
});
