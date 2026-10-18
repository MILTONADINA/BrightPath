import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';

const quotaMocks = vi.hoisted(() => ({
  check: vi.fn(),
  usage: vi.fn(),
}));

vi.mock('@/lib/entitlements/quotaService', () => ({
  checkQuotaAvailable: quotaMocks.check,
  getCurrentUsage: quotaMocks.usage,
  checkAndIncrementQuota: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'user-1', tenant_id: 'tenant-1' } }),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn() }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn() }));

import { useQuota } from '@/hooks/useQuota';
import { useQuotaWarning } from '@/hooks/useQuotaWarning';

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  quotaMocks.check.mockReset();
  quotaMocks.usage.mockReset();
});

describe('quota read truthfulness', () => {
  it('exposes status and usage failures instead of coercing them to unlimited/zero', async () => {
    quotaMocks.check.mockRejectedValue(new Error('status unavailable'));
    quotaMocks.usage.mockRejectedValue(new Error('usage unavailable'));

    const { result } = renderHook(() => useQuota('max_students'), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.availability).toBe('error');
    expect(result.current.status).toBeNull();
    expect(result.current.currentUsage).toBeNull();
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.refetch).toEqual(expect.any(Function));
  });

  it('marks unresolved reads pending rather than temporarily unlimited', () => {
    quotaMocks.check.mockReturnValue(new Promise(() => {}));
    quotaMocks.usage.mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useQuota('max_students'), { wrapper: createWrapper() });

    expect(result.current.availability).toBe('pending');
    expect(result.current.currentUsage).toBeNull();
    expect(result.current.isAtLimit).toBeNull();
  });

  it('turns a failed read into an explicit retryable warning state, never Infinity', async () => {
    quotaMocks.check.mockRejectedValue(new Error('quota service unavailable'));
    quotaMocks.usage.mockRejectedValue(new Error('quota service unavailable'));

    const { result } = renderHook(() => useQuotaWarning('max_students'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.availability).toBe('error'));
    expect(result.current.shouldShowWarning).toBe(true);
    expect(result.current.warningLevel).toBe('error');
    expect(result.current.remaining).toBeNull();
    expect(result.current.retry).toEqual(expect.any(Function));
  });
});
