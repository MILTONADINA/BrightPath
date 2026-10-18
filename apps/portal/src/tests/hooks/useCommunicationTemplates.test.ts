import { beforeEach, describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const backendGet = vi.hoisted(() => vi.fn());

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: backendGet,
    post: vi.fn().mockResolvedValue({ data: { id: 'tmpl-1', template_name: 'Test' } }),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: backendGet },
}));

vi.mock('@/hooks/useToast', () => ({
  toast: vi.fn(),
  useToast: () => ({ toast: vi.fn() }),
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

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useCommunicationTemplates } from '@/hooks/useCommunicationTemplates';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useCommunicationTemplates', () => {
  beforeEach(() => {
    backendGet.mockReset();
    backendGet.mockImplementation(async (url: string) => {
      if (url === '/communication/templates') {
        return {
          data: [
            { id: 'template-alpha', template_name: 'Alpha template', created_at: '2026-08-01T00:00:00Z' },
            { id: 'template-beta', template_name: 'Beta template', created_at: '2026-08-02T00:00:00Z' },
          ],
        };
      }
      if (url === '/communication/approvals') {
        return { data: [{ id: 'approval-pending', status: 'pending', created_at: '2026-08-03T00:00:00Z' }] };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
  });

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

  it('returns tagged template and approval content from successful reads', async () => {
    const { result } = renderHook(() => useCommunicationTemplates(), { wrapper });

    await waitFor(() => expect(result.current.templates).toHaveLength(2));

    expect(result.current.templates.map((template) => template.id)).toEqual([
      'template-alpha',
      'template-beta',
    ]);
    expect(result.current.pendingApprovals).toHaveLength(1);
    expect(result.current.pendingApprovals[0].id).toBe('approval-pending');
    expect(result.current.error).toBeNull();
  });

  it('exposes a template read failure instead of converting it to an empty success', async () => {
    const outage = new Error('template service unavailable');
    backendGet.mockImplementation(async (url: string) => {
      if (url === '/communication/templates') throw outage;
      return { data: [{ id: 'approval-survives', status: 'pending', created_at: '2026-08-03T00:00:00Z' }] };
    });
    const { result } = renderHook(() => useCommunicationTemplates(), { wrapper });

    await waitFor(() => expect(result.current.error).toBe(outage));

    expect(result.current.templates).toHaveLength(0);
    expect(result.current.pendingApprovals).toHaveLength(1);
    expect(result.current.pendingApprovals[0].id).toBe('approval-survives');
    expect(backendGet).toHaveBeenCalledWith('/communication/templates', {
      params: { limit: 100 },
    });
  });

  it('preserves a legitimate empty template response as a successful empty state', async () => {
    backendGet.mockImplementation(async (url: string) => ({ data: url === '/communication/templates' ? [] : [] }));
    const { result } = renderHook(() => useCommunicationTemplates(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.templates).toHaveLength(0);
    expect(result.current.pendingApprovals).toHaveLength(0);
    expect(result.current.error).toBeNull();
    expect(backendGet).toHaveBeenCalledTimes(2);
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
