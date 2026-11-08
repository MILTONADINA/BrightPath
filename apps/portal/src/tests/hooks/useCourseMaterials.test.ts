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

// The upload is one multipart POST to /course-materials: the server stores the
// bytes and mints the Storage key (INV-STORAGE-003). No presigned-URL call.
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

  it('posts the file as multipart to the served /course-materials route (server mints the key)', async () => {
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

    expect(backendPostMock).toHaveBeenCalledTimes(1);
    const [url, body, config] = backendPostMock.mock.calls[0] as [string, FormData, { headers: Record<string, string> }];
    expect(url).toBe('/course-materials');
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('title')).toBe('Lecture 1');
    expect(body.get('description')).toBe('desc');
    expect(body.get('course_id')).toBe('c1');
    expect(body.get('category')).toBe('document');
    expect(body.get('is_published')).toBe('true');
    // Empty class_id is omitted, not sent as an empty UUID.
    expect(body.has('class_id')).toBe(false);
    // The bytes travel as the `file` part; no client-chosen storage key is sent.
    const sent = body.get('file') as File;
    expect(sent.name).toBe('notes.pdf');
    expect(sent.type).toBe('application/pdf');
    expect(body.has('file_path')).toBe(false);
    expect(config.headers['Content-Type']).toBe('multipart/form-data');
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
