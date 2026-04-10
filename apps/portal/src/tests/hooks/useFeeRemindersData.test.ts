import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/financial', () => ({
  fetchFeeReminderRules: vi.fn().mockResolvedValue([]),
  createFeeReminderRule: vi.fn().mockResolvedValue({ id: 'r1' }),
  updateFeeReminderRule: vi.fn().mockResolvedValue({ id: 'r1' }),
  deleteFeeReminderRule: vi.fn().mockResolvedValue(undefined),
  fetchMessageTemplates: vi.fn().mockResolvedValue([]),
  createMessageTemplate: vi.fn().mockResolvedValue({ id: 'tpl1' }),
  fetchFeeReminderStats: vi.fn().mockResolvedValue({}),
  fetchFeeReminderLogs: vi.fn().mockResolvedValue([]),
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

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useFeeRemindersData } from '@/hooks/useFeeRemindersData';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useFeeRemindersData', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useFeeRemindersData(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('rules');
    expect(result.current).toHaveProperty('rulesLoading');
    expect(result.current).toHaveProperty('templates');
    expect(result.current).toHaveProperty('stats');
    expect(result.current).toHaveProperty('logs');
  });

  it('returns dialog state handlers', () => {
    const { result } = renderHook(() => useFeeRemindersData(), { wrapper });
    expect(result.current).toHaveProperty('isAddRuleOpen');
    expect(result.current).toHaveProperty('setIsAddRuleOpen');
    expect(result.current).toHaveProperty('isAddTemplateOpen');
    expect(result.current).toHaveProperty('setIsAddTemplateOpen');
  });

  it('returns new rule/template state', () => {
    const { result } = renderHook(() => useFeeRemindersData(), { wrapper });
    expect(result.current).toHaveProperty('newRule');
    expect(result.current).toHaveProperty('setNewRule');
    expect(result.current).toHaveProperty('newTemplate');
    expect(result.current).toHaveProperty('setNewTemplate');
  });

  it('returns action handlers', () => {
    const { result } = renderHook(() => useFeeRemindersData(), { wrapper });
    expect(result.current).toHaveProperty('handleCreateRule');
    expect(result.current).toHaveProperty('handleCreateTemplate');
    expect(result.current).toHaveProperty('handleToggleRule');
    expect(result.current).toHaveProperty('handleDeleteRule');
  });

  it('isAddRuleOpen defaults to false', () => {
    const { result } = renderHook(() => useFeeRemindersData(), { wrapper });
    expect(result.current.isAddRuleOpen).toBe(false);
  });

  it('isAddTemplateOpen defaults to false', () => {
    const { result } = renderHook(() => useFeeRemindersData(), { wrapper });
    expect(result.current.isAddTemplateOpen).toBe(false);
  });

  it('newRule has expected initial shape', () => {
    const { result } = renderHook(() => useFeeRemindersData(), { wrapper });
    expect(result.current.newRule).toHaveProperty('name');
    expect(result.current.newRule).toHaveProperty('trigger_type');
    expect(result.current.newRule).toHaveProperty('trigger_days');
    expect(result.current.newRule).toHaveProperty('channel');
  });

  it('createRule mutation is accessible', () => {
    const { result } = renderHook(() => useFeeRemindersData(), { wrapper });
    expect(result.current).toHaveProperty('createRule');
  });
});
