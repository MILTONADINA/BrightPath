import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    profile: { id: 'user-1', tenant_id: 'tenant-abc' },
  })),
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

const { mockSendEdgeFunctionSMS, mockIncrementUsage } = vi.hoisted(() => ({
  mockSendEdgeFunctionSMS: vi.fn().mockResolvedValue({ success: true, messageId: 'msg-1' }),
  mockIncrementUsage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/api/sms', () => ({
  sendEdgeFunctionSMS: mockSendEdgeFunctionSMS,
}));

vi.mock('@/lib/entitlements/quotaService', () => ({
  incrementUsage: mockIncrementUsage,
}));

import { useSMS, useSendBulkSms, useSendSms } from '@/hooks/useSMS';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useSMS', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      profile: { id: 'user-1', tenant_id: 'tenant-abc' },
    } as never);
    // Restore implementations after clearAllMocks
    mockSendEdgeFunctionSMS.mockResolvedValue({ success: true, messageId: 'msg-1' });
    mockIncrementUsage.mockResolvedValue(undefined);
    vi.mocked(requirePermission).mockResolvedValue(true as never);
    vi.mocked(logAuditEvent).mockResolvedValue(undefined as never);
  });

  describe('return shape', () => {
    it('returns all expected fields', () => {
      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      expect(result.current).toHaveProperty('sendSMS');
      expect(result.current).toHaveProperty('sendSMSAsync');
      expect(result.current).toHaveProperty('isLoading');
      expect(result.current).toHaveProperty('isError');
      expect(result.current).toHaveProperty('error');
    });

    it('sendSMS is a function', () => {
      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.sendSMS).toBeTypeOf('function');
    });

    it('starts with isLoading=false', () => {
      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.isLoading).toBe(false);
    });

    it('starts with isError=false', () => {
      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.isError).toBe(false);
    });
  });

  describe('sendSMS', () => {
    it('calls sendEdgeFunctionSMS with the params', async () => {
      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      const params = { to: '+254700000001', message: 'Hello student!' };

      await act(async () => {
        result.current.sendSMS(params);
      });

      await act(async () => {});
      expect(mockSendEdgeFunctionSMS).toHaveBeenCalledWith(params);
    });

    it('shows success toast on send', async () => {
      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({ to: '+254700000001', message: 'Test' });
      });

      await act(async () => {});
      expect(toast.success).toHaveBeenCalledWith('SMS sent successfully');
    });

    it('shows error toast when not authenticated', async () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as never);

      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({ to: '+254700000001', message: 'Test' });
      });

      await act(async () => {});
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Failed to send SMS')
      );
    });

    it('shows error toast on API failure', async () => {
      mockSendEdgeFunctionSMS.mockRejectedValue(new Error('Gateway timeout'));

      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({ to: '+254700000001', message: 'Test' });
      });

      await act(async () => {});
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Gateway timeout')
      );
    });

    it('calls requirePermission for notifications', async () => {
      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({ to: '+254700000001', message: 'Test' });
      });

      await act(async () => {});
      expect(requirePermission).toHaveBeenCalledWith('user-1', 'create', 'notifications');
    });

    it('logs audit event with recipient count for single recipient', async () => {
      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({ to: '+254700000001', message: 'Test' });
      });

      await act(async () => {});
      expect(logAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'sms.sent',
          details: expect.objectContaining({ recipients: 1 }),
        })
      );
    });

    it('counts array recipients correctly', async () => {
      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({
          to: ['+254700000001', '+254700000002', '+254700000003'],
          message: 'Bulk test',
        });
      });

      await act(async () => {});
      expect(logAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          details: expect.objectContaining({ recipients: 3 }),
        })
      );
    });

    it('increments usage quota after successful send', async () => {
      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({ to: '+254700000001', message: 'Test' });
      });

      await act(async () => {});
      expect(mockIncrementUsage).toHaveBeenCalledWith('tenant-abc', 'sms_sent', 1);
    });

    it('does not fail the send if usage tracking fails', async () => {
      mockIncrementUsage.mockRejectedValue(new Error('Quota tracking unavailable'));

      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({ to: '+254700000001', message: 'Test' });
      });

      await act(async () => {});
      // SMS still succeeded
      expect(toast.success).toHaveBeenCalledWith('SMS sent successfully');
      // Error toast NOT called for the usage tracking failure
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('does not increment usage when success=false', async () => {
      mockSendEdgeFunctionSMS.mockResolvedValue({ success: false });

      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({ to: '+254700000001', message: 'Test' });
      });

      await act(async () => {});
      expect(mockIncrementUsage).not.toHaveBeenCalled();
    });
  });

  describe('aliases', () => {
    it('useSendBulkSms is the same as useSMS', () => {
      expect(useSendBulkSms).toBe(useSMS);
    });

    it('useSendSms is the same as useSMS', () => {
      expect(useSendSms).toBe(useSMS);
    });

    it('useSendBulkSms returns same shape as useSMS', () => {
      const { result } = renderHook(() => useSendBulkSms(), {
        wrapper: makeWrapper(),
      });

      expect(result.current).toHaveProperty('sendSMS');
      expect(result.current).toHaveProperty('isLoading');
    });
  });
});
