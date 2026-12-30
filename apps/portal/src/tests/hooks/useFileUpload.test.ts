import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/lib/api/storage', () => ({
  uploadFile: vi.fn().mockResolvedValue({ publicUrl: 'https://example.com/file.pdf' }),
  deleteFile: vi.fn().mockResolvedValue(undefined),
  downloadFile: vi.fn().mockResolvedValue(new Blob(['content'], { type: 'text/plain' })),
}));

vi.mock('@/lib/input-sanitization', () => ({
  validateFile: vi.fn().mockReturnValue({ valid: true, error: null }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// Mock navigator.onLine
Object.defineProperty(navigator, 'onLine', { value: true, writable: true });

import { useFileUpload } from '@/hooks/useFileUpload';
import * as storageApi from '@/lib/api/storage';

describe('useFileUpload', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useFileUpload());
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('uploadFile');
    expect(result.current).toHaveProperty('deleteFile');
    expect(result.current).toHaveProperty('downloadFile');
    expect(result.current).toHaveProperty('isUploading');
    expect(result.current).toHaveProperty('uploadProgress');
  });

  it('isUploading defaults to false', () => {
    const { result } = renderHook(() => useFileUpload());
    expect(result.current.isUploading).toBe(false);
  });

  it('uploadProgress defaults to 0', () => {
    const { result } = renderHook(() => useFileUpload());
    expect(result.current.uploadProgress).toBe(0);
  });

  it('uploadFile is a function', () => {
    const { result } = renderHook(() => useFileUpload());
    expect(typeof result.current.uploadFile).toBe('function');
  });

  it('deleteFile is a function', () => {
    const { result } = renderHook(() => useFileUpload());
    expect(typeof result.current.deleteFile).toBe('function');
  });

  it('downloadFile is a function', () => {
    const { result } = renderHook(() => useFileUpload());
    expect(typeof result.current.downloadFile).toBe('function');
  });

  it('deleteFile returns a Promise', async () => {
    const { result } = renderHook(() => useFileUpload());
    const ret = result.current.deleteFile('bucket', 'path/to/file.pdf');
    expect(ret).toBeInstanceOf(Promise);
    const ok = await ret;
    expect(typeof ok).toBe('boolean');
  });

  it('downloadFile returns a Promise', async () => {
    const { result } = renderHook(() => useFileUpload());
    const ret = result.current.downloadFile({ reservationId: 'reservation-1' });
    expect(ret).toBeInstanceOf(Promise);
    expect(await ret).toBeInstanceOf(Blob);
    expect(storageApi.downloadFile).toHaveBeenCalledWith({ reservationId: 'reservation-1' });
  });
});
