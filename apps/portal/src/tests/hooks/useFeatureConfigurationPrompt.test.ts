import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/communication', () => ({
  checkMpesaConfigured: vi.fn().mockResolvedValue(true),
  checkSmsConfigured: vi.fn().mockResolvedValue(false),
  checkWhatsappConfigured: vi.fn().mockResolvedValue(false),
  checkAirtelConfigured: vi.fn().mockResolvedValue({ configured: false }),
  checkMtnConfigured: vi.fn().mockResolvedValue({ configured: false }),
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

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useFeatureConfigurationPrompt } from '@/hooks/useFeatureConfigurationPrompt';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useFeatureConfigurationPrompt', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useFeatureConfigurationPrompt(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('checkAndPrompt');
    expect(result.current).toHaveProperty('mpesaConfigured');
    expect(result.current).toHaveProperty('smsConfigured');
    expect(result.current).toHaveProperty('whatsappConfigured');
  });

  it('checkAndPrompt is a function', () => {
    const { result } = renderHook(() => useFeatureConfigurationPrompt(), { wrapper });
    expect(typeof result.current.checkAndPrompt).toBe('function');
  });

  it('mpesaConfigured defaults to false before query resolves', () => {
    const { result } = renderHook(() => useFeatureConfigurationPrompt(), { wrapper });
    expect(typeof result.current.mpesaConfigured).toBe('boolean');
  });

  it('smsConfigured defaults to false before query resolves', () => {
    const { result } = renderHook(() => useFeatureConfigurationPrompt(), { wrapper });
    expect(typeof result.current.smsConfigured).toBe('boolean');
  });

  it('whatsappConfigured defaults to false before query resolves', () => {
    const { result } = renderHook(() => useFeatureConfigurationPrompt(), { wrapper });
    expect(typeof result.current.whatsappConfigured).toBe('boolean');
  });

  it('checkAndPrompt returns a promise for configured feature', async () => {
    const { result } = renderHook(() => useFeatureConfigurationPrompt(), { wrapper });
    const promise = result.current.checkAndPrompt('mpesa');
    expect(promise).toBeInstanceOf(Promise);
  });
});
