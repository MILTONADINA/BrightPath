import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({
    canAccessRoute: vi.fn().mockReturnValue(true),
    canUseFeature: vi.fn().mockResolvedValue(true),
  }),
}));

vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({
    entitlements: [],
    isLoading: false,
    hasFeature: vi.fn(() => true),
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useFilteredNavigation } from '@/hooks/useFilteredNavigation';
import type { FilteredNavItem } from '@/hooks/useFilteredNavigation';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

const sampleItems: FilteredNavItem[] = [
  { title: 'Dashboard', href: '/portal/dashboard' },
  { title: 'Students', href: '/portal/students', featureKey: 'student_management' },
  { title: 'Finance', href: '/portal/finance', featureKey: 'fee_management' },
];

describe('useFilteredNavigation', () => {
  it('returns items and isLoading', () => {
    const { result } = renderHook(() => useFilteredNavigation(sampleItems), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('items');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('items is an array', () => {
    const { result } = renderHook(() => useFilteredNavigation(sampleItems), { wrapper });
    expect(Array.isArray(result.current.items)).toBe(true);
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useFilteredNavigation(sampleItems), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('works with empty items array', () => {
    const { result } = renderHook(() => useFilteredNavigation([]), { wrapper });
    expect(result.current).toBeDefined();
    expect(Array.isArray(result.current.items)).toBe(true);
    expect(result.current.items).toHaveLength(0);
  });

  it('works with items having no featureKey', () => {
    const simpleItems: FilteredNavItem[] = [
      { title: 'Home', href: '/portal' },
    ];
    const { result } = renderHook(() => useFilteredNavigation(simpleItems), { wrapper });
    expect(result.current).toBeDefined();
    expect(Array.isArray(result.current.items)).toBe(true);
  });
});
