import { beforeEach, describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

vi.mock('@/lib/api/tenant', () => ({
  getTenantCountryPresetId: vi.fn().mockResolvedValue('KE'),
  fetchDetailedCountryPreset: vi.fn().mockResolvedValue({
    id: 'KE',
    name: 'Kenya',
    currency: 'KES',
    country_code: 'KE',
    phone_prefix: '+254',
    formats: {
      date: 'DD/MM/YYYY',
      phone: { mask: '+254 ### ### ###' },
    },
    education: {
      gradeScales: [],
      levels: [],
      examBoards: [],
    },
  }),
  fetchCountryPresets: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/hooks/useToast', () => ({
  toast: vi.fn(),
  useToast: () => ({ toast: vi.fn() }),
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

import { useCountryPreset } from '@/hooks/useCountryPreset';
import * as tenantApi from '@/lib/api/tenant';

describe('useCountryPreset', () => {
  beforeEach(() => {
    vi.mocked(tenantApi.getTenantCountryPresetId).mockReset().mockResolvedValue('ke');
    vi.mocked(tenantApi.fetchDetailedCountryPreset).mockReset().mockResolvedValue({
      id: 'ke',
      name: 'Kenya',
      country_name: 'Kenya',
      currency: 'KES',
      country_code: 'KE',
      timezone: 'Africa/Nairobi',
      language: 'en',
      grading_system: 'CBC',
      formats: { date: 'DD/MM/YYYY' },
    });
  });

  it('returns expected properties', () => {
    const { result } = renderHook(() => useCountryPreset('t1'));
    expect(result.current).toHaveProperty('preset');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('formatCurrency');
    expect(result.current).toHaveProperty('formatPhone');
    expect(result.current).toHaveProperty('formatDate');
    expect(result.current).toHaveProperty('getGradeScales');
    expect(result.current).toHaveProperty('getEducationLevels');
    expect(result.current).toHaveProperty('getExamBoards');
    expect(result.current).toHaveProperty('reload');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useCountryPreset('t1'));
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('formatCurrency is a function', () => {
    const { result } = renderHook(() => useCountryPreset('t1'));
    expect(typeof result.current.formatCurrency).toBe('function');
  });

  it('formatDate is a function', () => {
    const { result } = renderHook(() => useCountryPreset('t1'));
    expect(typeof result.current.formatDate).toBe('function');
  });

  it('getGradeScales is a function', () => {
    const { result } = renderHook(() => useCountryPreset('t1'));
    expect(typeof result.current.getGradeScales).toBe('function');
  });

  it('reload is a function', () => {
    const { result } = renderHook(() => useCountryPreset('t1'));
    expect(typeof result.current.reload).toBe('function');
  });

  it('works without tenantId', () => {
    const { result } = renderHook(() => useCountryPreset());
    expect(result.current).toBeDefined();
    expect(result.current.isLoading).toBe(false);
  });

  it('formatCurrency returns a string when no preset', () => {
    const { result } = renderHook(() => useCountryPreset());
    const formatted = result.current.formatCurrency(100);
    expect(typeof formatted).toBe('string');
  });

  it('loads a configured Kenya preset through the authoritative contract', async () => {
    const { result } = renderHook(() => useCountryPreset('t1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.preset).toEqual(expect.objectContaining({
      id: 'ke',
      name: 'Kenya',
      currency: 'KES',
      formats: { date: 'DD/MM/YYYY' },
    }));
  });

  it('reserves null for a successful configured-absence response', async () => {
    vi.mocked(tenantApi.getTenantCountryPresetId).mockResolvedValue(null);
    const { result } = renderHook(() => useCountryPreset('t1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.preset).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it('exposes an unknown configured id as an error', async () => {
    vi.mocked(tenantApi.fetchDetailedCountryPreset).mockRejectedValue(
      new Error('Configured country preset zz was not found'),
    );
    const { result } = renderHook(() => useCountryPreset('t1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toEqual(expect.objectContaining({
      message: 'Configured country preset zz was not found',
    }));
  });

  it('exposes a transport failure instead of rendering an unset preset', async () => {
    vi.mocked(tenantApi.getTenantCountryPresetId).mockRejectedValue(
      new Error('country service unavailable'),
    );
    const { result } = renderHook(() => useCountryPreset('t1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toEqual(expect.objectContaining({
      message: 'country service unavailable',
    }));
  });
});
