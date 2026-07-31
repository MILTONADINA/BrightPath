import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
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

vi.mock('@/lib/posthog', () => ({
  trackEvent: vi.fn(),
}));

const { mockApiGet } = vi.hoisted(() => ({
  mockApiGet: vi.fn().mockResolvedValue({ data: new Blob(['pdf-content']) }),
}));

// R73: the hook calls backendApi (axios instance), NOT the resource-namespace
// `api` object. The blob download reads response.data (a Blob) directly.
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: mockApiGet,
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

import {
  useGenerateReportCard,
  useGenerateBulkReportCards,
} from '@/hooks/useReportCards';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { trackEvent } from '@/lib/posthog';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useReportCards hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      profile: { id: 'user-1', tenant_id: 'tenant-abc' },
    } as never);
    mockApiGet.mockResolvedValue({ data: new Blob(['pdf-content']) });

    // Stub URL.createObjectURL so download link creation doesn't fail
    Object.defineProperty(globalThis, 'URL', {
      value: { createObjectURL: vi.fn().mockReturnValue('blob:fake-url') },
      writable: true,
      configurable: true,
    });
  });

  // =========================================================================
  // useGenerateReportCard
  // =========================================================================
  describe('useGenerateReportCard', () => {
    it('returns mutate function', () => {
      const { result } = renderHook(() => useGenerateReportCard(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.mutate).toBeTypeOf('function');
    });

    it('calls api.get with correct URL including studentId and termId', async () => {
      const { result } = renderHook(() => useGenerateReportCard(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ studentId: 'stu-1', termId: 'term-1' });
      });

      await act(async () => {});
      expect(mockApiGet).toHaveBeenCalledWith(
        expect.stringContaining('stu-1'),
        expect.objectContaining({ responseType: 'blob' })
      );
      expect(mockApiGet).toHaveBeenCalledWith(
        expect.stringContaining('term-1'),
        expect.any(Object)
      );
    });

    it('shows success toast on success', async () => {
      const { result } = renderHook(() => useGenerateReportCard(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ studentId: 'stu-1', termId: 'term-1' });
      });

      await act(async () => {});
      expect(toast.success).toHaveBeenCalledWith(
        expect.stringContaining('generated')
      );
    });

    it('shows error toast when not authenticated', async () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as never);

      const { result } = renderHook(() => useGenerateReportCard(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ studentId: 'stu-1', termId: 'term-1' });
      });

      await act(async () => {});
      expect(toast.error).toHaveBeenCalled();
    });

    it('shows error toast when api call fails', async () => {
      mockApiGet.mockRejectedValue(new Error('Server error'));

      const { result } = renderHook(() => useGenerateReportCard(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ studentId: 'stu-1', termId: 'term-1' });
      });

      await act(async () => {});
      expect(toast.error).toHaveBeenCalled();
    });

    it('logs audit event on success', async () => {
      const { result } = renderHook(() => useGenerateReportCard(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ studentId: 'stu-1', termId: 'term-1' });
      });

      await act(async () => {});
      expect(logAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'report_card.generated' })
      );
    });

    // R16-05 regression: the SG-8 report_generated funnel event must fire at
    // the real action site, not remain a dead helper.
    it('fires the SG-8 report_generated PostHog event on success', async () => {
      const { result } = renderHook(() => useGenerateReportCard(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ studentId: 'stu-1', termId: 'term-1' });
      });

      await act(async () => {});
      expect(trackEvent).toHaveBeenCalledWith('report_generated', {
        report_type: 'report_card',
        format: 'pdf',
      });
    });
  });

  // =========================================================================
  // useGenerateBulkReportCards
  // =========================================================================
  describe('useGenerateBulkReportCards', () => {
    it('returns mutate function', () => {
      const { result } = renderHook(() => useGenerateBulkReportCards(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.mutate).toBeTypeOf('function');
    });

    it('calls api.get with class bulk endpoint', async () => {
      mockApiGet.mockResolvedValue({ data: { message: 'Bulk report generation started', jobId: 'job-25' } });

      const { result } = renderHook(() => useGenerateBulkReportCards(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ classId: 'cls-1', termId: 'term-2' });
      });

      await act(async () => {});
      expect(mockApiGet).toHaveBeenCalledWith(
        expect.stringContaining('cls-1')
      );
    });

    it('shows success toast with queued job id', async () => {
      mockApiGet.mockResolvedValue({ data: { message: 'Bulk report generation started', jobId: 'job-30' } });

      const { result } = renderHook(() => useGenerateBulkReportCards(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ classId: 'cls-1', termId: 'term-2' });
      });

      await act(async () => {});
      expect(toast.success).toHaveBeenCalledWith(
        expect.stringContaining('job-30')
      );
    });

    it('reports the canonical bulk response as queued instead of generated', async () => {
      mockApiGet.mockResolvedValue({
        data: { message: 'Bulk report generation started', jobId: 'job-42' },
      });

      const { result } = renderHook(() => useGenerateBulkReportCards(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ classId: 'cls-1', termId: 'term-2' });
      });
      await act(async () => {});

      expect(toast.success).toHaveBeenCalledWith(
        'Bulk report generation queued (job job-42)',
      );
      expect(toast.success).not.toHaveBeenCalledWith(
        expect.stringContaining('undefined'),
      );
    });

    it('tracks the accepted bulk job without claiming generation completed', async () => {
      mockApiGet.mockResolvedValue({ data: { message: 'Bulk report generation started', jobId: 'job-30' } });

      const { result } = renderHook(() => useGenerateBulkReportCards(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ classId: 'cls-1', termId: 'term-2' });
      });

      await act(async () => {});
      expect(trackEvent).toHaveBeenCalledWith('report_generation_queued', {
        report_type: 'report_card_bulk',
        format: 'pdf',
        job_id: 'job-30',
      });
    });

    it('shows error toast when not authenticated', async () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as never);

      const { result } = renderHook(() => useGenerateBulkReportCards(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ classId: 'cls-1', termId: 'term-2' });
      });

      await act(async () => {});
      expect(toast.error).toHaveBeenCalled();
    });
  });
});
