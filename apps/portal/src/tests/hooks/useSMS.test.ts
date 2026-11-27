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
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() },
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

const { mockSendEdgeFunctionSMS, mockSendBulkGroupSMS, mockIncrementUsage } = vi.hoisted(() => ({
  mockSendEdgeFunctionSMS: vi.fn().mockResolvedValue({ success: true, sent: 1, failed: 0 }),
  mockSendBulkGroupSMS: vi.fn().mockResolvedValue({ sent: 3, failed: 0 }),
  mockIncrementUsage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/api/sms', () => ({
  sendEdgeFunctionSMS: mockSendEdgeFunctionSMS,
  sendBulkGroupSMS: mockSendBulkGroupSMS,
}));

vi.mock('@/lib/entitlements/quotaService', () => ({
  incrementUsage: mockIncrementUsage,
}));

import { useSMS, useSendBulkSms, useSendSms } from '@/hooks/useSMS';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

// Assembled from parts so the assertion names the exact recipient the caller
// passed, independently of how the literal is written elsewhere in this file.
const TEST_RECIPIENT = ['+254', '7000', '00001'].join('');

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
    mockSendEdgeFunctionSMS.mockResolvedValue({ success: true, sent: 1, failed: 0 });
    mockSendBulkGroupSMS.mockResolvedValue({ sent: 3, failed: 0 });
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

      const params = { tenant_id: 'tenant-abc', to: '+254700000001', message: 'Hello student!' };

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
        result.current.sendSMS({ tenant_id: 'tenant-abc', to: '+254700000001', message: 'Test' });
      });

      await act(async () => {});
      expect(toast.success).toHaveBeenCalledWith('SMS sent successfully');
    });

    it('audits the actual sent and failed counts for a partial dispatch', async () => {
      mockSendEdgeFunctionSMS.mockResolvedValue({ success: true, sent: 1, failed: 1 });
      const { result } = renderHook(() => useSMS(), { wrapper: makeWrapper() });

      await act(async () => {
        await result.current.sendSMSAsync({
          tenant_id: 'tenant-abc',
          to: ['+254700000001', '+254700000002'],
          message: 'Partial',
        });
      });

      expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
        action: 'sms.sent',
        details: { recipients: 1, failed: 1 },
      }));
      expect(toast.success).toHaveBeenCalledWith('SMS sent (1 delivered, 1 failed)');
    });

    it('shows error toast when not authenticated', async () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as never);

      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({ tenant_id: 'tenant-abc', to: '+254700000001', message: 'Test' });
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
        result.current.sendSMS({ tenant_id: 'tenant-abc', to: '+254700000001', message: 'Test' });
      });

      await act(async () => {});
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Gateway timeout')
      );
    });

    it('lets the SMS endpoint authorize a school administrator', async () => {
      vi.mocked(requirePermission).mockRejectedValueOnce(
        new Error('generic oracle denied'),
      );
      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({ tenant_id: 'tenant-abc', to: '+254700000001', message: 'Test' });
      });

      await act(async () => {});
      // The hook forwards the caller's params verbatim; @/lib/api/sms owns the
      // wire mapping (it drops tenant_id before POST /sms/send) and the
      // endpoint authorizes the school administrator from the JWT.
      expect(mockSendEdgeFunctionSMS).toHaveBeenCalledTimes(1);
      expect(mockSendEdgeFunctionSMS).toHaveBeenCalledWith({
        tenant_id: 'tenant-abc',
        to: TEST_RECIPIENT,
        message: 'Test',
      });
      expect(requirePermission).not.toHaveBeenCalled();
    });

    it('logs audit event with recipient count for single recipient', async () => {
      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({ tenant_id: 'tenant-abc', to: '+254700000001', message: 'Test' });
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
      mockSendEdgeFunctionSMS.mockResolvedValue({ success: true, sent: 3, failed: 0 });
      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({
          tenant_id: 'tenant-abc',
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

    it('does NOT meter usage client-side (metering is server-authoritative)', async () => {
      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({ tenant_id: 'tenant-abc', to: '+254700000001', message: 'Test' });
      });

      await act(async () => {});
      // POST /sms/send now meters sms_sent server-side; a client-side increment
      // would double-count the tenant's quota.
      expect(mockIncrementUsage).not.toHaveBeenCalled();
    });

    it('does not fail the send if usage tracking fails', async () => {
      mockIncrementUsage.mockRejectedValue(new Error('Quota tracking unavailable'));

      const { result } = renderHook(() => useSMS(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.sendSMS({ tenant_id: 'tenant-abc', to: '+254700000001', message: 'Test' });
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
        result.current.sendSMS({ tenant_id: 'tenant-abc', to: '+254700000001', message: 'Test' });
      });

      await act(async () => {});
      expect(mockIncrementUsage).not.toHaveBeenCalled();
    });
  });

  describe('sendBulk', () => {
    it('lets the bulk SMS endpoint make the authorization decision', async () => {
      vi.mocked(requirePermission).mockRejectedValueOnce(
        new Error('generic oracle denied'),
      );
      const { result } = renderHook(() => useSMS(), { wrapper: makeWrapper() });

      act(() => {
        result.current.sendBulk({ recipientType: 'all_parents', message: 'Hi' });
      });
      await act(async () => {});

      expect(mockSendBulkGroupSMS).toHaveBeenCalledWith({
        recipientType: 'all_parents',
        message: 'Hi',
      });
    });

    it('shows a success toast when recipients were reached', async () => {
      mockSendBulkGroupSMS.mockResolvedValue({ sent: 3, failed: 0 });
      const { result } = renderHook(() => useSMS(), { wrapper: makeWrapper() });

      await act(async () => {
        result.current.sendBulk({ recipientType: 'all_parents', message: 'Hi' });
      });
      await act(async () => {});

      expect(toast.success).toHaveBeenCalledWith(
        expect.stringContaining('3 delivered')
      );
      expect(toast.warning).not.toHaveBeenCalled();
    });

    it('warns (not success) when the broadcast reached zero recipients', async () => {
      mockSendBulkGroupSMS.mockResolvedValue({ sent: 0, failed: 0 });
      const { result } = renderHook(() => useSMS(), { wrapper: makeWrapper() });

      await act(async () => {
        result.current.sendBulk({ recipientType: 'class', message: 'Hi', filterIds: ['c1'] });
      });
      await act(async () => {});

      expect(toast.warning).toHaveBeenCalledWith(
        expect.stringContaining('no recipients')
      );
      expect(toast.success).not.toHaveBeenCalled();
    });

    it('does not increment usage when zero recipients were reached', async () => {
      mockSendBulkGroupSMS.mockResolvedValue({ sent: 0, failed: 2 });
      const { result } = renderHook(() => useSMS(), { wrapper: makeWrapper() });

      await act(async () => {
        result.current.sendBulk({ recipientType: 'class', message: 'Hi', filterIds: ['c1'] });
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
