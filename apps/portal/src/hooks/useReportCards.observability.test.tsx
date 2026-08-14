import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  apiGet: vi.fn(),
  toastError: vi.fn(),
  toastInfo: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'user-r101', tenant_id: 'tenant-r101' } }),
}));
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: mocks.apiGet },
}));
vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/lib/posthog', () => ({ trackEvent: vi.fn() }));
vi.mock('sonner', () => ({
  toast: {
    error: mocks.toastError,
    info: mocks.toastInfo,
    success: mocks.toastSuccess,
  },
}));

import { useGenerateBulkReportCards } from './useReportCards';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

const queued = {
  data: { message: 'Bulk report generation started', jobId: 'job-r101' },
};
const completed = {
  data: {
    jobId: 'job-r101',
    status: 'completed',
    error: null,
    result: {
      count: 1,
      urls: ['https://download.test/student-r101.pdf'],
      files: [
        {
          studentId: 'student-r101',
          storagePath: 'tenant-r101/term-r101/student-r101.pdf',
          downloadUrl: 'https://download.test/student-r101.pdf',
        },
      ],
    },
  },
};

describe('queued report-card delivery observability', () => {
  beforeEach(() => vi.clearAllMocks());

  it('polls the durable result and exposes a user-triggered download', async () => {
    mocks.apiGet.mockResolvedValueOnce(queued).mockResolvedValueOnce(completed);
    const click = vi.fn();
    const realCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      const element = realCreate(tag);
      if (tag === 'a') element.click = click;
      return element;
    });
    const { result } = renderHook(() => useGenerateBulkReportCards(), {
      wrapper,
    });

    act(() =>
      result.current.mutate({ classId: 'class-r101', termId: 'term-r101' }),
    );
    await waitFor(() => expect(result.current.jobStatus).toBe('completed'));

    const readyCall = mocks.toastSuccess.mock.calls.find(([message]) =>
      String(message).includes('1 report card ready'),
    );
    expect(readyCall?.[1]).toMatchObject({
      action: { label: 'Download reports' },
    });
    act(() => readyCall?.[1].action.onClick());
    expect(click).toHaveBeenCalledTimes(1);
    expect(result.current.deliveryResult).toEqual(completed.data.result);
  });

  it('exposes a failed job and retry instead of reporting completion', async () => {
    mocks.apiGet.mockResolvedValueOnce(queued).mockResolvedValueOnce({
      data: {
        jobId: 'job-r101',
        status: 'failed',
        result: null,
        error: 'signer unavailable R101',
      },
    });
    const { result } = renderHook(() => useGenerateBulkReportCards(), {
      wrapper,
    });

    act(() =>
      result.current.mutate({ classId: 'class-r101', termId: 'term-r101' }),
    );
    await waitFor(() => expect(result.current.jobStatus).toBe('failed'));

    expect(result.current.deliveryResult).toBeNull();
    expect(result.current.jobError).toHaveProperty(
      'message',
      'signer unavailable R101',
    );
    expect(result.current.retryDelivery).toBeTypeOf('function');
    expect(mocks.toastSuccess).not.toHaveBeenCalledWith(
      expect.stringContaining('ready'),
      expect.anything(),
    );
  });

  it('preserves a genuine completed zero-report result as empty, not failed', async () => {
    mocks.apiGet.mockResolvedValueOnce(queued).mockResolvedValueOnce({
      data: {
        jobId: 'job-r101',
        status: 'completed',
        result: { count: 0, urls: [], files: [] },
        error: null,
      },
    });
    const { result } = renderHook(() => useGenerateBulkReportCards(), {
      wrapper,
    });

    act(() =>
      result.current.mutate({ classId: 'empty-class', termId: 'term-r101' }),
    );
    await waitFor(() => expect(result.current.jobStatus).toBe('completed'));

    expect(result.current.jobError).toBeNull();
    expect(result.current.deliveryResult).toEqual({
      count: 0,
      urls: [],
      files: [],
    });
    expect(mocks.toastInfo).toHaveBeenCalledWith(
      'No report cards were generated for this class',
    );
  });
});
