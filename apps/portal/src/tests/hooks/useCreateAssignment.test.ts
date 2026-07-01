/**
 * Regression test for teacher assignment creation arg-order bug.
 *
 * useCreateAssignment must call createAssignmentWithContext(tenantId, data)
 * — the wrapper signature is (tenantId, data) and forwards the SECOND arg as
 * the request body. A prior bug passed (data, context), so the real
 * AssignmentFormData was discarded and the server-derived context object was
 * POSTed, which the backend's forbidNonWhitelisted ValidationPipe rejects (400).
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React from 'react';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';

vi.mock('@/contexts/AuthContext');
vi.mock('@/lib/authorization/checkPermissions');
vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('@/lib/api/assignments', () => ({
  createAssignmentWithContext: vi
    .fn()
    .mockResolvedValue({ id: 'assignment-1', title: 'Algebra HW' }),
}));

describe('useCreateAssignment arg-order', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
      },
    });

    const mockProfile = {
      id: 'user-1',
      tenant_id: 'tenant-1',
      school_id: 'school-1',
      role: 'teacher' as const,
      full_name: 'Test Teacher',
      email: 'teacher@test.com',
      phone: '1234567890',
      avatar_url: null,
    };
    // @ts-expect-error - partial mock
    vi.mocked(useAuth).mockReturnValue({
      profile: mockProfile,
      user: {
        id: 'user-1',
        app_metadata: {},
        user_metadata: {},
        aud: 'authenticated',
        created_at: new Date().toISOString(),
      },
      isLoading: false,
      signOut: vi.fn(),
    });
    vi.mocked(requirePermission).mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  it('calls createAssignmentWithContext(tenantId, formData) — not (formData, context)', async () => {
    const assignmentsApi = await import('@/lib/api/assignments');
    const { useCreateAssignment } = await import('@/hooks/useAssignments/teacher-crud');
    const { result } = renderHook(() => useCreateAssignment(), { wrapper });

    const formData = {
      title: 'Algebra HW',
      assignment_type: 'homework' as const,
      course_id: 'course-1',
      class_section_id: 'class-1',
      term_id: 'term-1',
      due_date: '2026-12-15T23:59:59Z',
      total_points: 100,
    };

    await result.current.mutateAsync(formData);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    // First arg MUST be the tenant id string (used for routing/scope), and the
    // SECOND arg MUST be the real form payload that gets POSTed as the body.
    expect(assignmentsApi.createAssignmentWithContext).toHaveBeenCalledWith(
      'tenant-1',
      formData,
    );

    const [firstArg, secondArg] = vi.mocked(
      assignmentsApi.createAssignmentWithContext,
    ).mock.calls[0];
    expect(firstArg).toBe('tenant-1');
    expect(secondArg).toMatchObject({ title: 'Algebra HW', course_id: 'course-1' });
    // Guard against the regression: the payload must NOT be a server-derived
    // context object with tenantId/schoolId/createdBy keys.
    expect(secondArg).not.toHaveProperty('tenantId');
    expect(secondArg).not.toHaveProperty('createdBy');
  });
});
