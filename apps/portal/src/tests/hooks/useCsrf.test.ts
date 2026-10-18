import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/lib/csrf', () => ({
  generateCsrfToken: vi.fn().mockResolvedValue('mock-csrf-token-new'),
  getCsrfToken: vi.fn().mockResolvedValue('mock-csrf-token-existing'),
  validateCsrfToken: vi.fn().mockResolvedValue(true),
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

import { useCsrf } from '@/hooks/useCsrf';

describe('useCsrf', () => {
  it('returns expected properties', () => {
    const { result } = renderHook(() => useCsrf());
    expect(result.current).toHaveProperty('token');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('refreshToken');
    expect(result.current).toHaveProperty('validate');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useCsrf());
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('refreshToken is a function', () => {
    const { result } = renderHook(() => useCsrf());
    expect(typeof result.current.refreshToken).toBe('function');
  });

  it('validate is a function', () => {
    const { result } = renderHook(() => useCsrf());
    expect(typeof result.current.validate).toBe('function');
  });

  it('token is initially null or string', () => {
    const { result } = renderHook(() => useCsrf());
    expect(result.current.token === null || typeof result.current.token === 'string').toBe(true);
  });
});
