import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  get: vi.fn(),
  getErrors: vi.fn(),
  cancel: vi.fn(),
  retry: vi.fn(),
  toast: vi.fn(),
  logError: vi.fn(),
}));

vi.mock('@/lib/api/imports', () => ({
  createBulkImportJob: (...args: unknown[]) => mocks.create(...args),
  getBulkImportJob: (...args: unknown[]) => mocks.get(...args),
  getBulkImportJobErrors: (...args: unknown[]) => mocks.getErrors(...args),
  cancelBulkImportJob: (...args: unknown[]) => mocks.cancel(...args),
  retryBulkImportJob: (...args: unknown[]) => mocks.retry(...args),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/lib/pii-safe-logger', () => ({ safeLogger: { error: mocks.logError } }));

import { useBulkImportJob } from '@/components/import/bulk-import/useImportWizard/useBulkImportJob';

const pending = {
  id: 'job-1', entityType: 'students', fileName: 'students.csv', status: 'pending',
  totalRows: 2, processedRows: 0, createdRows: 0, failedRows: 0, errors: [],
  errorsTotal: 0, errorsTruncated: false, canCancel: true, canRetry: false,
  createdAt: '2026-09-04T00:00:00.000Z', completedAt: null,
};

describe('useBulkImportJob', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.create.mockResolvedValue(pending);
    mocks.get.mockResolvedValue(pending);
    mocks.getErrors.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 100, hasMore: false },
    });
    mocks.cancel.mockResolvedValue({ ...pending, status: 'cancelled', canCancel: false });
    mocks.retry.mockResolvedValue(pending);
    window.sessionStorage.clear();
  });

  afterEach(() => vi.useRealTimers());

  it('submits once and exposes durable processing state', async () => {
    const { result } = renderHook(() => useBulkImportJob());
    await act(() => result.current.startImportJob({
      entityType: 'students', rows: [{}], organizationId: 'org-1',
      idempotencyKey: '12345678',
    }));
    expect(mocks.create).toHaveBeenCalledOnce();
    expect(result.current.importJob?.id).toBe('job-1');
    expect(result.current.isJobProcessing).toBe(true);
  });

  it('polls a queued job and announces completion exactly once', async () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    mocks.get.mockResolvedValue({
      ...pending, status: 'completed', processedRows: 2, createdRows: 2,
      canCancel: false, completedAt: '2026-09-04T00:01:00.000Z',
    });
    const { result } = renderHook(() => useBulkImportJob(onComplete));
    await act(() => result.current.startImportJob({
      entityType: 'students', rows: [{}], organizationId: 'org-1',
      idempotencyKey: '12345678',
    }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
    });
    expect(onComplete).toHaveBeenCalledOnce();
    expect(mocks.get).toHaveBeenCalledWith('job-1');
  });

  it('requests server-side cancellation instead of pretending locally', async () => {
    const { result } = renderHook(() => useBulkImportJob());
    await act(() => result.current.startImportJob({
      entityType: 'students', rows: [{}], organizationId: 'org-1',
      idempotencyKey: '12345678',
    }));
    await act(() => result.current.cancelImportJob());
    expect(mocks.cancel).toHaveBeenCalledWith('job-1');
    expect(result.current.importJob?.status).toBe('cancelled');
  });

  it('recovers the actor-owned active job after a page reload', async () => {
    window.sessionStorage.setItem('brightpath:bulk-import:active-job', 'job-1');
    const { result } = renderHook(() => useBulkImportJob());

    await waitFor(() => expect(result.current.importJob?.id).toBe('job-1'));
    expect(mocks.get).toHaveBeenCalledWith('job-1');
  });

  it('traverses bounded error pages instead of hiding failures after the inline sample', async () => {
    vi.useFakeTimers();
    const failures = Array.from({ length: 51 }, (_, index) => ({
      row: index + 2,
      message: `failure-${index}`,
    }));
    mocks.get.mockResolvedValue({
      ...pending,
      status: 'completed_with_errors',
      totalRows: 51,
      processedRows: 51,
      failedRows: 51,
      errors: failures.slice(0, 50),
      errorsTotal: 51,
      errorsTruncated: true,
      canCancel: false,
      completedAt: '2026-09-04T00:01:00.000Z',
    });
    mocks.getErrors.mockResolvedValue({
      data: failures,
      meta: { total: 51, page: 1, limit: 100, hasMore: false },
    });
    const { result } = renderHook(() => useBulkImportJob());
    await act(() => result.current.startImportJob({
      entityType: 'students', rows: [{}], organizationId: 'org-1',
      idempotencyKey: '12345678',
    }));
    await act(async () => vi.advanceTimersByTimeAsync(2_000));

    expect(mocks.getErrors).toHaveBeenCalledWith('job-1', 1, 100);
    expect(result.current.importJob?.errors).toHaveLength(51);
    expect(result.current.importJob?.errorsTruncated).toBe(false);
  });

  it.each([
    { name: 'preserves all 500 source failures across five pages', sizes: [100, 100, 100, 100, 100], valid: true },
    { name: 'rejects an oversized single final page', sizes: [501], valid: false },
    { name: 'rejects cumulative overflow on the final page', sizes: [100, 100, 100, 100, 101], valid: false },
  ])('$name', async ({ sizes, valid }) => {
    vi.useFakeTimers();
    const failures = Array.from({ length: 501 }, (_, index) => ({
      row: index + 2, message: `failure-${index}`,
    }));
    mocks.get.mockResolvedValue({
      ...pending, totalRows: 500, processedRows: 500, failedRows: 500,
      status: 'completed_with_errors', errors: failures.slice(0, 50),
      errorsTotal: 500, errorsTruncated: true, canCancel: false,
    });
    let offset = 0;
    mocks.getErrors.mockImplementation(async (_id: string, page: number) => {
      const data = failures.slice(offset, offset + sizes[page - 1]);
      offset += data.length;
      return { data, meta: { total: 500, page, limit: 100, hasMore: page < sizes.length } };
    });
    const { result } = renderHook(() => useBulkImportJob());
    await act(() => result.current.startImportJob({
      entityType: 'students', rows: [{}], organizationId: 'org-1', idempotencyKey: '12345678',
    }));
    await act(async () => vi.advanceTimersByTimeAsync(2_000));

    expect(mocks.getErrors.mock.calls).toEqual(sizes.map((_, index) => ['job-1', index + 1, 100]));
    if (valid) {
      expect(result.current.importJob?.errors).toEqual(failures.slice(0, 500));
      const errors = result.current.importJob?.errors ?? [];
      expect(errors[errors.length - 1]?.row).toBe(501);
      expect(result.current.importJob?.errorsTruncated).toBe(false);
      expect(mocks.logError).not.toHaveBeenCalled();
    } else {
      expect(mocks.logError).toHaveBeenCalledWith(
        'Unable to refresh bulk import progress',
        new Error('Bulk import errors exceeded the 500-row bound'),
      );
      expect(result.current.importJob).toEqual(pending);
      expect(mocks.toast).toHaveBeenCalledTimes(1); // No false terminal announcement.
      expect(window.sessionStorage.getItem('brightpath:bulk-import:active-job')).toBe('job-1');
    }
  });

  it('rejects endless empty pages without publishing an incomplete result', async () => {
    vi.useFakeTimers();
    mocks.get.mockResolvedValue({ ...pending, errorsTruncated: true });
    mocks.getErrors.mockResolvedValue({ data: [], meta: { total: 1, hasMore: true } });
    const { result } = renderHook(() => useBulkImportJob());
    await act(() => result.current.startImportJob({
      entityType: 'students', rows: [{}], organizationId: 'org-1', idempotencyKey: '12345678',
    }));
    await act(async () => vi.advanceTimersByTimeAsync(2_000));
    expect(mocks.getErrors).toHaveBeenCalledTimes(5);
    expect(mocks.logError).toHaveBeenCalledWith(
      'Unable to refresh bulk import progress',
      new Error('Bulk import error pagination exceeded its row bound'),
    );
    expect(result.current.importJob).toEqual(pending);
  });
});
