import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/communication', () => ({
  fetchAutomationWorkflows: vi.fn().mockResolvedValue([]),
  createAutomationWorkflow: vi.fn().mockResolvedValue({ id: 'wf-1' }),
  updateAutomationWorkflow: vi.fn().mockResolvedValue({ id: 'wf-1' }),
  toggleAutomationWorkflow: vi.fn().mockResolvedValue({ id: 'wf-1', is_active: true }),
  deleteAutomationWorkflow: vi.fn().mockResolvedValue(undefined),
  fetchWorkflowExecutions: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/hooks/useToast', () => ({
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

import { useAutomationWorkflows, useWorkflowExecutions } from '@/hooks/useAutomationWorkflows';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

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
});

describe('useWorkflowExecutions', () => {
  it('returns executions and isLoading', () => {
    const { result } = renderHook(() => useWorkflowExecutions('wf-1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('executions');
    expect(result.current).toHaveProperty('isLoading');
  });
});
