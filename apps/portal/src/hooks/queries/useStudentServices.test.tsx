import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCreateStudent = vi.fn();
const mockSetStudentStatus = vi.fn();

vi.mock('@/lib/api/students', () => ({
  createStudent: (...args: unknown[]) => mockCreateStudent(...args),
  setStudentStatus: (...args: unknown[]) => mockSetStudentStatus(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'admin-1', tenant_id: 'tenant-1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import {
  useCreateStudent,
  useUpdateStudentStatus,
} from './useStudentServices';

describe('student mutation cache invalidation', () => {
  let queryClient: QueryClient;
  let invalidate: ReturnType<typeof vi.spyOn>;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    mockCreateStudent.mockResolvedValue({ id: 'student-1' });
    mockSetStudentStatus.mockResolvedValue({ id: 'student-1', status: 'suspended' });
  });

  it('refreshes Students page totals after creating a student', async () => {
    const { result } = renderHook(() => useCreateStudent(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        first_name: 'Ada',
        last_name: 'Okafor',
      } as Parameters<typeof result.current.mutateAsync>[0]);
    });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['student-stats'] });
  });

  it('refreshes Students page status totals after a status change', async () => {
    const { result } = renderHook(() => useUpdateStudentStatus(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        studentId: 'student-1',
        status: 'suspended',
      });
    });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['student-stats'] });
  });
});
