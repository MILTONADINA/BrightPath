import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/lms', () => ({
  fetchCourseMaterialsWithDetails: vi.fn().mockResolvedValue([]),
  updateCourseMaterialPublishStatus: vi.fn().mockResolvedValue({ id: 'mat-1', is_published: true }),
  deleteCourseMaterialWithStorage: vi.fn().mockResolvedValue(undefined),
  downloadCourseMaterial: vi.fn().mockResolvedValue('https://example.com/file'),
}));

// The upload flow now mirrors the hardened UploadMaterialDialog: it uploads via
// storageService (served presigned-URL flow) then POSTs the record to the served
// /course-materials route — NOT the unserved /lms/materials* routes.
const uploadCourseMaterialMock = vi.fn().mockResolvedValue({ fileId: 'file-1', fileName: 'notes.pdf' });
vi.mock('@/lib/services/storageService', () => ({
  uploadCourseMaterial: (...args: unknown[]) => uploadCourseMaterialMock(...args),
  // INV-STORAGE-006: run the attach once (FILE.NOT_READY handling is unit
  // tested in storageService.test.ts).
  attachWhenReady: (attach: () => Promise<unknown>) => attach(),
}));

const backendPostMock = vi.fn().mockResolvedValue({ data: { id: 'mat-1' } });
vi.mock('@/lib/backend-api', () => ({
  backendApi: { post: (...args: unknown[]) => backendPostMock(...args) },
}));

vi.mock('@/lib/input-sanitization', () => ({
  validateFile: vi.fn().mockReturnValue({ valid: true }),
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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useCourseMaterials,
  useUploadCourseMaterial,
  usePublishCourseMaterial,
  useDeleteCourseMaterial,
  useDownloadCourseMaterial,
} from '@/hooks/useCourseMaterials';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useCourseMaterials', () => {
  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useCourseMaterials(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useCourseMaterials(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });
});

describe('useUploadCourseMaterial', () => {
  beforeEach(() => {
    uploadCourseMaterialMock.mockClear();
    backendPostMock.mockClear();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useUploadCourseMaterial(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useUploadCourseMaterial(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });

  it('uploads via storageService then POSTs the record to the served /course-materials route', async () => {
    const { result } = renderHook(() => useUploadCourseMaterial(), { wrapper });
    const file = new File(['x'], 'notes.pdf', { type: 'application/pdf' });

    result.current.mutate({
      file,
      metadata: {
        course_id: 'c1',
        class_id: null,
        title: 'Lecture 1',
        description: 'desc',
        category: 'document',
        is_published: true,
      },
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    // Served presigned-URL upload (POST /files/upload-url → PUT → POST /files/confirm)
    expect(uploadCourseMaterialMock).toHaveBeenCalledWith('t1', file);
    // Served record create — NOT the unserved /lms/materials
    expect(backendPostMock).toHaveBeenCalledWith('/course-materials', expect.objectContaining({
      title: 'Lecture 1',
      course_id: 'c1',
      category: 'document',
      file_name: 'notes.pdf',
      file_id: 'file-1',
      file_type: 'application/pdf',
      is_published: true,
    }));
    // INV-STORAGE-006: never a provider path in the create body.
    const body = backendPostMock.mock.calls[0][1] as Record<string, unknown>;
    expect(body).not.toHaveProperty('file_path');
    expect(body).not.toHaveProperty('file_url');
  });
});

describe('usePublishCourseMaterial', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => usePublishCourseMaterial(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => usePublishCourseMaterial(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});

describe('useDeleteCourseMaterial', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useDeleteCourseMaterial(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});

describe('useDownloadCourseMaterial', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useDownloadCourseMaterial(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});
