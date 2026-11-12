/**
 * R25-SWEEP regression: fee-reminder hooks must call the financial api-client with
 * the REAL payload as the first arg (tenant is derived from the JWT). The previous
 * call sites passed (tenant_id, payload), so the tenant UUID became the body/filter
 * and the real payload/filter was silently dropped — writes never persisted and
 * list filters returned the wrong/empty data with an HTTP 200.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/financial', () => ({
  fetchFeeReminderRules: vi.fn().mockResolvedValue([]),
  createFeeReminderRule: vi.fn().mockResolvedValue({ id: 'r1' }),
  fetchFeeReminderLogs: vi.fn().mockResolvedValue([]),
  fetchFeeReminderStats: vi.fn().mockResolvedValue({}),
  fetchMessageTemplates: vi.fn().mockResolvedValue([]),
  createMessageTemplate: vi.fn().mockResolvedValue({ id: 'tpl1' }),
  updateMessageTemplate: vi.fn().mockResolvedValue({ id: 'tpl1' }),
  deleteMessageTemplate: vi.fn().mockResolvedValue(undefined),
  triggerFeeReminders: vi.fn().mockResolvedValue({ processed: 0 }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 'tenant-uuid', school_id: 's1' },
    user: { id: 'u1' },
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

import * as financialApi from '@/lib/api/financial';
import {
  useFeeReminderLogs,
  useMessageTemplates,
  useCreateMessageTemplate,
} from '@/hooks/useFeeReminders/logs-templates';
import { useCreateFeeReminderRule } from '@/hooks/useFeeReminders/rules';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useFeeReminders api-client arg contract (R25-SWEEP)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('useFeeReminderLogs maps filters to (ruleId, limit) — never tenant_id leading', async () => {
    renderHook(() => useFeeReminderLogs({ ruleId: 'rule-1', limit: 50 }), { wrapper });
    await waitFor(() => expect(financialApi.fetchFeeReminderLogs).toHaveBeenCalled());
    expect(financialApi.fetchFeeReminderLogs).toHaveBeenCalledWith('rule-1', 50);
    expect(financialApi.fetchFeeReminderLogs).not.toHaveBeenCalledWith(
      'tenant-uuid',
      expect.anything()
    );
  });

  it('useMessageTemplates passes the category filter only', async () => {
    renderHook(() => useMessageTemplates('sms' as never), { wrapper });
    await waitFor(() => expect(financialApi.fetchMessageTemplates).toHaveBeenCalled());
    expect(financialApi.fetchMessageTemplates).toHaveBeenCalledWith('sms');
    expect(financialApi.fetchMessageTemplates).not.toHaveBeenCalledWith(
      'tenant-uuid',
      'sms'
    );
  });

  it('useCreateMessageTemplate posts the template body (not the tenant id)', async () => {
    const { result } = renderHook(() => useCreateMessageTemplate(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({
        name: 'Overdue',
        category: 'sms' as never,
        body: 'Pay your fees',
      });
    });
    expect(financialApi.createMessageTemplate).toHaveBeenCalledTimes(1);
    const arg = vi.mocked(financialApi.createMessageTemplate).mock.calls[0][0];
    // The first arg must be the template object, never the tenant UUID string.
    expect(typeof arg).toBe('object');
    expect(arg).toMatchObject({ name: 'Overdue', type: 'sms', body: 'Pay your fees' });
    expect(arg).not.toBe('tenant-uuid');
  });

  it('useCreateFeeReminderRule posts the rule body (not the tenant id)', async () => {
    const { result } = renderHook(() => useCreateFeeReminderRule(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({
        name: 'After due',
        trigger_type: 'after_due',
        days_offset: 7,
        channels: ['sms'],
        is_enabled: true,
      });
    });
    expect(financialApi.createFeeReminderRule).toHaveBeenCalledTimes(1);
    const arg = vi.mocked(financialApi.createFeeReminderRule).mock.calls[0][0];
    expect(typeof arg).toBe('object');
    expect(arg).toMatchObject({ name: 'After due', trigger_type: 'after_due' });
    expect(arg).not.toBe('tenant-uuid');
  });
});
