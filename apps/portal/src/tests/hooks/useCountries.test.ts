import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/lib/api/tenant', () => ({
  fetchCountryPresets: vi.fn().mockResolvedValue([
    { id: 'ke', country_code: 'KE', country_name: 'Kenya', currency: 'KES', language: 'en', timezone: 'Africa/Nairobi', date_format: 'DD/MM/YYYY' },
    { id: 'ng', country_code: 'NG', country_name: 'Nigeria', currency: 'NGN', language: 'en', timezone: 'Africa/Lagos', date_format: 'DD/MM/YYYY' },
  ]),
}));

vi.mock('@/lib/constants/countries', () => ({
  ALL_AFRICAN_COUNTRIES: [
    { code: 'KE', name: 'Kenya', currency: 'KES', phoneCode: '+254' },
  ],
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useCountries } from '@/hooks/useCountries';

describe('useCountries', () => {
  it('returns countries, isLoading, and error', () => {
    const { result } = renderHook(() => useCountries());
    expect(result.current).toHaveProperty('countries');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
  });

  it('countries is an array', () => {
    const { result } = renderHook(() => useCountries());
    expect(Array.isArray(result.current.countries)).toBe(true);
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useCountries());
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('starts with fallback countries from constants', () => {
    const { result } = renderHook(() => useCountries());
    // Initial render uses ALL_AFRICAN_COUNTRIES as default
    expect(result.current.countries.length).toBeGreaterThan(0);
  });
});
