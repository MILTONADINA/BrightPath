import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/tenant', () => ({
  getTenantIdFromAuth: vi.fn().mockResolvedValue('t1'),
  fetchTenantConfigTable: vi.fn().mockResolvedValue({
    currency: { code: 'KES', symbol: 'KSh', name: 'Kenyan Shilling', decimals: 2, position: 'before' },
    phone: { country_code: 'KE', dial_code: '+254', format: '+254 XXX XXX XXX', validation_regex: '^\\+254[17]\\d{8}$', example: '+254712345678' },
    locale: { code: 'en-KE', language: 'en', date_format: 'DD/MM/YYYY', time_format: '24h', first_day_of_week: 1, timezone: 'Africa/Nairobi' },
    grading: { system: 'percentage', scale_min: 0, scale_max: 100, passing_grade: 50, grade_labels: [] },
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useTenantConfig } from '@/hooks/useTenantConfig';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useTenantConfig', () => {
  it('returns config, currency, phone, locale, grading and isLoading', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    expect(result.current).toHaveProperty('config');
    expect(result.current).toHaveProperty('currency');
    expect(result.current).toHaveProperty('phone');
    expect(result.current).toHaveProperty('locale');
    expect(result.current).toHaveProperty('grading');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('returns helper functions', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    expect(typeof result.current.formatCurrency).toBe('function');
    expect(typeof result.current.formatPhone).toBe('function');
    expect(typeof result.current.validatePhone).toBe('function');
    expect(typeof result.current.getGradeLabel).toBe('function');
    expect(typeof result.current.isPassingGrade).toBe('function');
  });

  it('formatCurrency returns a string', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    const formatted = result.current.formatCurrency(1000);
    expect(typeof formatted).toBe('string');
    expect(formatted).toContain('1,000');
  });

  it('formatCurrency without symbol returns only the number', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    const formatted = result.current.formatCurrency(1000, false);
    expect(typeof formatted).toBe('string');
  });

  it('validatePhone returns a boolean', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    const valid = result.current.validatePhone('+254712345678');
    expect(typeof valid).toBe('boolean');
  });

  it('isPassingGrade returns true for score at or above passing threshold', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    expect(result.current.isPassingGrade(50)).toBe(true);
    expect(result.current.isPassingGrade(80)).toBe(true);
  });

  it('isPassingGrade returns false for score below passing threshold', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    expect(result.current.isPassingGrade(49)).toBe(false);
  });

  it('getGradeLabel returns a string', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    const label = result.current.getGradeLabel(75);
    expect(typeof label).toBe('string');
  });

  it('currency defaults to KES config', () => {
    const { result } = renderHook(() => useTenantConfig(), { wrapper });
    expect(result.current.currency.code).toBe('KES');
  });
});
