import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import * as financialApi from '@/lib/api/financial';

vi.mock('@/lib/api/financial', () => ({
  fetchFeeReminderRules: vi.fn().mockResolvedValue({
    data: [],
    meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
  }),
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
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('refetch');
  });

  for (const [label, apiCall] of [
    ['rules', financialApi.fetchFeeReminderRules],
    ['templates', financialApi.fetchMessageTemplates],
    ['statistics', financialApi.fetchFeeReminderStats],
    ['history', financialApi.fetchFeeReminderLogs],
  ] as const) {
    it(`keeps a rejected ${label} read distinct from a legitimate blank console`, async () => {
      vi.mocked(apiCall).mockRejectedValueOnce(new Error(`${label} unavailable`));
      const { result } = renderHook(() => useFeeRemindersData(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.error).toEqual(
        expect.objectContaining({ message: `${label} unavailable` }),
      );
      expect(result.current.refetch).toEqual(expect.any(Function));
    });
  }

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

  it('newRule has the backend-DTO initial shape', () => {
    const { result } = renderHook(() => useFeeRemindersData(), { wrapper });
    expect(result.current.newRule).toEqual({
      name: '',
      trigger_type: 'before_due',
      days_offset: 7,
      channels: ['sms'],
      message_template_id: '',
      is_enabled: true,
    });
    // Legacy keys that the backend ValidationPipe would reject must be absent.
    expect(result.current.newRule).not.toHaveProperty('trigger_days');
    expect(result.current.newRule).not.toHaveProperty('channel');
    expect(result.current.newRule).not.toHaveProperty('min_amount_due');
    expect(result.current.newRule).not.toHaveProperty('template_id');
  });

  it('createRule mutation is accessible', () => {
    const { result } = renderHook(() => useFeeRemindersData(), { wrapper });
    expect(result.current).toHaveProperty('createRule');
  });

  it('handleCreateRule posts the DTO-aligned payload (no rejected keys)', async () => {
    vi.mocked(financialApi.createFeeReminderRule).mockClear();
    const { result } = renderHook(() => useFeeRemindersData(), { wrapper });

    await act(async () => {
      result.current.handleCreateRule();
    });

    await waitFor(() =>
      expect(financialApi.createFeeReminderRule).toHaveBeenCalled()
    );
    const payload = vi.mocked(financialApi.createFeeReminderRule).mock.calls[0][0];
    expect(payload).toMatchObject({
      name: '',
      trigger_type: 'before_due',
      days_offset: 7,
      channels: ['sms'],
      is_enabled: true,
    });
    // Empty template id is dropped (DTO validates it as a UUID).
    expect(payload).not.toHaveProperty('message_template_id');
    // Wrong-enum / wrong-name keys must never reach the wire.
    expect(payload).not.toHaveProperty('trigger_days');
    expect(payload).not.toHaveProperty('channel');
    expect(payload).not.toHaveProperty('min_amount_due');
    expect(payload).not.toHaveProperty('template_id');
    expect(payload).not.toHaveProperty('is_active');
  });
});
