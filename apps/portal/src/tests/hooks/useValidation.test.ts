import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/analytics', () => ({
  fetchValidationRules: vi.fn().mockResolvedValue({
    minPasswordLength: 8,
    requireUppercase: true,
    requireNumbers: true,
  }),
  updateValidationRules: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/api/auth', () => ({
  getCurrentUser: vi.fn().mockResolvedValue({ id: 'u1' }),
  fetchUserProfile: vi.fn().mockResolvedValue({ id: 'u1', tenant_id: 't1' }),
}));

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

import {
  useValidationRules,
  useUpdateValidationRules,
} from '@/hooks/useValidation';

describe('useValidationRules', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useValidationRules(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useValidationRules(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });
});

describe('useUpdateValidationRules', () => {
  it('returns a function', () => {
    const { result } = renderHook(() => useUpdateValidationRules(), { wrapper });
    expect(typeof result.current).toBe('function');
  });

  it('function returns a promise when called', async () => {
    const { result } = renderHook(() => useUpdateValidationRules(), { wrapper });
    const rules = {
      password_rules: {
        min_length: 8,
        require_uppercase: true,
        require_number: true,
        require_symbol: false,
        label: 'Password',
      },
    };
    const promise = result.current(rules);
    expect(promise).toBeInstanceOf(Promise);
    await promise;
  });
});
