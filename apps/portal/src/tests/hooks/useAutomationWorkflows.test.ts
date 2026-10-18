import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Stable hoisted mock refs so call-argument shapes can be asserted (R14-09).
const api = vi.hoisted(() => ({
  fetchAutomationWorkflows: vi.fn(),
  createAutomationWorkflow: vi.fn(),
  updateAutomationWorkflow: vi.fn(),
  toggleAutomationWorkflow: vi.fn(),
  deleteAutomationWorkflow: vi.fn(),
  fetchWorkflowExecutions: vi.fn(),
}));

vi.mock('@/lib/api/communication', () => api);

vi.mock('@/hooks/useToast', () => ({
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

import { useAutomationWorkflows, useWorkflowExecutions } from '@/hooks/useAutomationWorkflows';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

beforeEach(() => {
  api.fetchAutomationWorkflows.mockReset().mockResolvedValue([]);
  api.createAutomationWorkflow.mockReset().mockResolvedValue({ id: 'wf-1' });
  api.updateAutomationWorkflow.mockReset().mockResolvedValue({ id: 'wf-1' });
  api.toggleAutomationWorkflow.mockReset().mockResolvedValue(undefined);
  api.deleteAutomationWorkflow.mockReset().mockResolvedValue(undefined);
  api.fetchWorkflowExecutions.mockReset().mockResolvedValue([]);
});

describe('useAutomationWorkflows', () => {
  it('returns workflows and mutation helpers', () => {
    const { result } = renderHook(() => useAutomationWorkflows(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('workflows');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('createWorkflow');
    expect(result.current).toHaveProperty('updateWorkflow');
    expect(result.current).toHaveProperty('toggleWorkflow');
    expect(result.current).toHaveProperty('deleteWorkflow');
  });

  it('createWorkflow is a function', () => {
    const { result } = renderHook(() => useAutomationWorkflows(), { wrapper });
    expect(typeof result.current.createWorkflow).toBe('function');
  });

  it('updateWorkflow is a function', () => {
    const { result } = renderHook(() => useAutomationWorkflows(), { wrapper });
    expect(typeof result.current.updateWorkflow).toBe('function');
  });

  it('toggleWorkflow is a function', () => {
    const { result } = renderHook(() => useAutomationWorkflows(), { wrapper });
    expect(typeof result.current.toggleWorkflow).toBe('function');
  });

  it('deleteWorkflow is a function', () => {
    const { result } = renderHook(() => useAutomationWorkflows(), { wrapper });
    expect(typeof result.current.deleteWorkflow).toBe('function');
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useAutomationWorkflows(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('exposes a rejected list read instead of collapsing it into an empty workflow list', async () => {
    api.fetchAutomationWorkflows.mockRejectedValueOnce(new Error('workflow list unavailable'));
    const { result } = renderHook(() => useAutomationWorkflows(), { wrapper });
    await waitFor(() => expect(result.current.error).toEqual(expect.objectContaining({ message: 'workflow list unavailable' })));
    expect(result.current.workflows).toBeUndefined();
  });
});

// R14-09 regression: every api-client call must NOT pass a stale leading
// tenant_id (the backend derives tenant from the JWT). A leading tenant_id
// shifts every real argument by one position. These tests pin the exact
// argument shape so the arg-shift cannot silently return.
describe('useAutomationWorkflows — api-client argument shape (R14-09)', () => {
  it('list query calls fetchAutomationWorkflows() with no tenant_id', async () => {
    renderHook(() => useAutomationWorkflows(), { wrapper });
    await waitFor(() => expect(api.fetchAutomationWorkflows).toHaveBeenCalled());
    expect(api.fetchAutomationWorkflows).toHaveBeenCalledWith();
    // The stale tenant_id must never be forwarded.
    expect(api.fetchAutomationWorkflows.mock.calls[0]).not.toContain('t1');
  });

  it('createWorkflow calls createAutomationWorkflow(payload) — payload first, no tenant_id', async () => {
    const { result } = renderHook(() => useAutomationWorkflows(), { wrapper });
    await act(async () => {
      result.current.createWorkflow({
        name: 'Welcome',
        description: 'desc',
        trigger_type: 'event',
        trigger_config: { foo: 'bar' },
        actions: [{ type: 'email', config: {} }],
      });
    });
    await waitFor(() => expect(api.createAutomationWorkflow).toHaveBeenCalled());
    expect(api.createAutomationWorkflow).toHaveBeenCalledTimes(1);
    const [arg0, arg1] = api.createAutomationWorkflow.mock.calls[0];
    // First (and only) arg is the workflow payload object, NOT the tenant id.
    expect(arg1).toBeUndefined();
    expect(arg0).not.toBe('t1');
    expect(arg0).toMatchObject({
      name: 'Welcome',
      trigger_type: 'event',
      trigger_config: { foo: 'bar' },
      is_enabled: true,
    });
  });

  it('updateWorkflow calls updateAutomationWorkflow(id, updates) — id first, no tenant_id', async () => {
    const { result } = renderHook(() => useAutomationWorkflows(), { wrapper });
    await act(async () => {
      result.current.updateWorkflow({ id: 'wf-42', name: 'Renamed' });
    });
    await waitFor(() => expect(api.updateAutomationWorkflow).toHaveBeenCalled());
    expect(api.updateAutomationWorkflow).toHaveBeenCalledWith('wf-42', { name: 'Renamed' });
  });

  it('toggleWorkflow calls toggleAutomationWorkflow(id, enabled) — id first, no tenant_id', async () => {
    const { result } = renderHook(() => useAutomationWorkflows(), { wrapper });
    await act(async () => {
      result.current.toggleWorkflow({ id: 'wf-7', enabled: false });
    });
    await waitFor(() => expect(api.toggleAutomationWorkflow).toHaveBeenCalled());
    expect(api.toggleAutomationWorkflow).toHaveBeenCalledWith('wf-7', false);
  });

  it('deleteWorkflow calls deleteAutomationWorkflow(id) — id only, no tenant_id', async () => {
    const { result } = renderHook(() => useAutomationWorkflows(), { wrapper });
    await act(async () => {
      result.current.deleteWorkflow('wf-99');
    });
    await waitFor(() => expect(api.deleteAutomationWorkflow).toHaveBeenCalled());
    expect(api.deleteAutomationWorkflow).toHaveBeenCalledWith('wf-99');
    expect(api.deleteAutomationWorkflow.mock.calls[0]).not.toContain('t1');
  });
});

describe('useWorkflowExecutions', () => {
  it('returns executions and isLoading', () => {
    const { result } = renderHook(() => useWorkflowExecutions('wf-1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('executions');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('fetchWorkflowExecutions is called with the workflow id', async () => {
    renderHook(() => useWorkflowExecutions('wf-1'), { wrapper });
    await waitFor(() => expect(api.fetchWorkflowExecutions).toHaveBeenCalled());
    expect(api.fetchWorkflowExecutions).toHaveBeenCalledWith('wf-1');
  });
});
