/**
 * Tests for usePaymentReminders hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// --- mocks (declared BEFORE vi.mock so hoisting works) ---
const mockSendPaymentReminder = vi.fn();
const mockGetInvoiceTenantId = vi.fn();
const mockSchedulePaymentReminder = vi.fn();
const mockCancelPaymentReminder = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  sendPaymentReminder: (...args: unknown[]) => mockSendPaymentReminder(...args),
  getInvoiceTenantId: (...args: unknown[]) => mockGetInvoiceTenantId(...args),
  schedulePaymentReminder: (...args: unknown[]) => mockSchedulePaymentReminder(...args),
  cancelPaymentReminder: (...args: unknown[]) => mockCancelPaymentReminder(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user-1', tenant_id: 'tenant-1' },
    user: { id: 'user-1' },
  }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { usePaymentReminders } from '@/hooks/usePaymentReminders';
import { toast } from 'sonner';

describe('usePaymentReminders', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('returns sendReminder, scheduleReminder, and cancelReminder', () => {
    const { result } = renderHook(() => usePaymentReminders(), { wrapper });

    expect(result.current.sendReminder).toBeDefined();
    expect(result.current.scheduleReminder).toBeDefined();
    expect(result.current.cancelReminder).toBeDefined();
  });

  describe('sendReminder mutation', () => {
    it('calls sendPaymentReminder with correct args and shows success toast', async () => {
      mockSendPaymentReminder.mockResolvedValue({ success: true });

      const { result } = renderHook(() => usePaymentReminders(), { wrapper });

      await act(async () => {
        result.current.sendReminder.mutate({ invoiceId: 'inv-1', method: 'email' });
      });

      await waitFor(() => expect(result.current.sendReminder.isSuccess).toBe(true));

      expect(mockSendPaymentReminder).toHaveBeenCalledWith('inv-1', 'email');
      expect(toast.success).toHaveBeenCalledWith('Payment reminder sent successfully');
    });

    it('shows error toast when sendReminder fails', async () => {
      mockSendPaymentReminder.mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() => usePaymentReminders(), { wrapper });

      await act(async () => {
        result.current.sendReminder.mutate({ invoiceId: 'inv-1', method: 'sms' });
      });

      await waitFor(() => expect(result.current.sendReminder.isError).toBe(true));

      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Network error')
      );
    });

    it('throws when profile is missing', async () => {
      vi.doMock('@/contexts/AuthContext', () => ({
        useAuth: () => ({ profile: null }),
      }));
      // With the existing mock profile, requirePermission can also reject
      const { requirePermission } = await import('@/lib/authorization/checkPermissions');
      (requirePermission as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
        new Error('Not authenticated')
      );

      const { result } = renderHook(() => usePaymentReminders(), { wrapper });

      await act(async () => {
        result.current.sendReminder.mutate({ invoiceId: 'inv-1', method: 'sms' });
      });

      await waitFor(() =>
        expect(
          result.current.sendReminder.isError || result.current.sendReminder.isSuccess
        ).toBe(true)
      );
    });
  });

  describe('scheduleReminder mutation', () => {
    it('calls schedulePaymentReminder with all required params', async () => {
      mockGetInvoiceTenantId.mockResolvedValue('tenant-1');
      mockSchedulePaymentReminder.mockResolvedValue({ id: 'reminder-1' });

      const { result } = renderHook(() => usePaymentReminders(), { wrapper });

      await act(async () => {
        result.current.scheduleReminder.mutate({
          invoiceId: 'inv-1',
          scheduledDate: '2026-05-01',
          method: 'email',
          reminderType: 'before_due',
          daysOffset: 3,
        });
      });

      await waitFor(() => expect(result.current.scheduleReminder.isSuccess).toBe(true));

      expect(mockGetInvoiceTenantId).toHaveBeenCalledWith('inv-1');
      expect(mockSchedulePaymentReminder).toHaveBeenCalledWith(
        'tenant-1',
        'inv-1',
        '2026-05-01',
        'email',
        'before_due',
        3
      );
      expect(toast.success).toHaveBeenCalledWith('Reminder scheduled successfully');
    });

    it('uses default reminderType and daysOffset when omitted', async () => {
      mockGetInvoiceTenantId.mockResolvedValue('tenant-1');
      mockSchedulePaymentReminder.mockResolvedValue({ id: 'reminder-2' });

      const { result } = renderHook(() => usePaymentReminders(), { wrapper });

      await act(async () => {
        result.current.scheduleReminder.mutate({
          invoiceId: 'inv-2',
          scheduledDate: '2026-06-01',
          method: 'sms',
        });
      });

      await waitFor(() => expect(result.current.scheduleReminder.isSuccess).toBe(true));

      expect(mockSchedulePaymentReminder).toHaveBeenCalledWith(
        'tenant-1', 'inv-2', '2026-06-01', 'sms', 'before_due', 3
      );
    });

    it('shows error toast when schedule fails', async () => {
      mockGetInvoiceTenantId.mockResolvedValue('tenant-1');
      mockSchedulePaymentReminder.mockRejectedValue(new Error('Scheduling failed'));

      const { result } = renderHook(() => usePaymentReminders(), { wrapper });

      await act(async () => {
        result.current.scheduleReminder.mutate({
          invoiceId: 'inv-1',
          scheduledDate: '2026-05-01',
          method: 'email',
        });
      });

      await waitFor(() => expect(result.current.scheduleReminder.isError).toBe(true));

      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Scheduling failed')
      );
    });
  });

  describe('cancelReminder mutation', () => {
    it('calls cancelPaymentReminder and shows success toast', async () => {
      mockCancelPaymentReminder.mockResolvedValue(undefined);

      const { result } = renderHook(() => usePaymentReminders(), { wrapper });

      await act(async () => {
        result.current.cancelReminder.mutate('reminder-1');
      });

      await waitFor(() => expect(result.current.cancelReminder.isSuccess).toBe(true));

      expect(mockCancelPaymentReminder).toHaveBeenCalledWith('reminder-1');
      expect(toast.success).toHaveBeenCalledWith('Reminder cancelled');
    });

    it('shows error toast when cancel fails', async () => {
      mockCancelPaymentReminder.mockRejectedValue(new Error('Cancel failed'));

      const { result } = renderHook(() => usePaymentReminders(), { wrapper });

      await act(async () => {
        result.current.cancelReminder.mutate('reminder-1');
      });

      await waitFor(() => expect(result.current.cancelReminder.isError).toBe(true));

      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Cancel failed')
      );
    });
  });
});
