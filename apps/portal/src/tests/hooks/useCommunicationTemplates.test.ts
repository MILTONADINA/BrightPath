import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: { id: 'tmpl-1', template_name: 'Test' } }),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/hooks/useToast', () => ({
  toast: vi.fn(),
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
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

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useCommunicationTemplates } from '@/hooks/useCommunicationTemplates';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useCommunicationTemplates', () => {
  it('returns expected properties', () => {
    const { result } = renderHook(() => useCommunicationTemplates(), { wrapper });
    expect(result.current).toHaveProperty('templates');
    expect(result.current).toHaveProperty('pendingApprovals');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('createTemplate');
    expect(result.current).toHaveProperty('requestApproval');
    expect(result.current).toHaveProperty('reviewApproval');
  });

  it('templates defaults to empty array', () => {
    const { result } = renderHook(() => useCommunicationTemplates(), { wrapper });
    expect(Array.isArray(result.current.templates)).toBe(true);
  });

  it('pendingApprovals defaults to empty array', () => {
    const { result } = renderHook(() => useCommunicationTemplates(), { wrapper });
    expect(Array.isArray(result.current.pendingApprovals)).toBe(true);
  });

  it('createTemplate is a function', () => {
    const { result } = renderHook(() => useCommunicationTemplates(), { wrapper });
    expect(typeof result.current.createTemplate).toBe('function');
  });

  it('requestApproval is a function', () => {
    const { result } = renderHook(() => useCommunicationTemplates(), { wrapper });
    expect(typeof result.current.requestApproval).toBe('function');
  });

  it('reviewApproval is a function', () => {
    const { result } = renderHook(() => useCommunicationTemplates(), { wrapper });
    expect(typeof result.current.reviewApproval).toBe('function');
  });

  it('isCreating starts as false', () => {
    const { result } = renderHook(() => useCommunicationTemplates(), { wrapper });
    expect(result.current.isCreating).toBe(false);
  });

  it('isRequesting starts as false', () => {
    const { result } = renderHook(() => useCommunicationTemplates(), { wrapper });
    expect(result.current.isRequesting).toBe(false);
  });

  it('isReviewing starts as false', () => {
    const { result } = renderHook(() => useCommunicationTemplates(), { wrapper });
    expect(result.current.isReviewing).toBe(false);
  });
});
