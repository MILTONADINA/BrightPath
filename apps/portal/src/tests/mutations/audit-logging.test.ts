/**
 * Mutation test for the real grade hook's audit-log side effect.
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { supabase } from '@/lib/auth/supabase-client';
import { type User } from '@supabase/supabase-js';


// Declare variables for mock control
declare global {
  var currentRoleData: Array<{ role: string; school_id: string }>;
  var createMockQueryBuilder: (tableName: string) => unknown;
}

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn(),
  logPaymentProcessing: vi.fn(),
}));
vi.mock('@/lib/entitlements/quotaService', () => ({
  quotaService: {
    checkAndThrow: vi.fn().mockResolvedValue(undefined),
    checkQuota: vi.fn().mockResolvedValue({ allowed: true, remaining: 100 }),
    incrementUsage: vi.fn().mockResolvedValue(undefined),
  },
  checkQuotaAvailable: vi.fn().mockResolvedValue({ allowed: true, remaining: 100, reason: null }),
  incrementUsage: vi.fn().mockResolvedValue(undefined),
}));

// Mock backendApi for permission checking
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({
      data: { allowed: true, roles: [{ role: 'teacher' }] }
    }),
    post: vi.fn().mockResolvedValue({
      data: { allowed: true }
    })
  }
}));

// Store role data per test
let currentRoleData: Array<{ role: string; school_id: string }> = [{ role: 'teacher', school_id: 'school-1' }];

// Create a mock implementation that returns different builders based on table name
const createMockQueryBuilder = (tableName: string) => {
  if (tableName === 'user_roles') {
    return {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockImplementation(() => {
        return Promise.resolve({
          data: currentRoleData,
          error: null,
        });
      }),
    };
  }
  // Default builder for other tables - will be overridden in tests
  return {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
  };
};

vi.mock('@/lib/api/grades', () => ({
  bulkUpsertGrades: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    from: vi.fn((tableName: string) => createMockQueryBuilder(tableName)),
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: 'user-1' } },
        error: null,
      }),
      getSession: vi.fn().mockResolvedValue({
        data: { session: { access_token: 'mock-token' } },
        error: null,
      }),
    },
    rpc: vi.fn(),
  },
}));

describe('Mutation Audit Logging Tests', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    // Reset role data to default
    currentRoleData = [{ role: 'teacher', school_id: 'school-1' }];
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          gcTime: 0,
        },
        mutations: {
          retry: false,
          gcTime: 0,
        },
      },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => {
    return React.createElement(QueryClientProvider, { client: queryClient }, children);
  };

  describe('Bulk Operations', () => {
    it('should log audit event for bulk grade upsert', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'teacher' as const,
        full_name: 'Test Teacher',
      };

      type AuthProfile = NonNullable<ReturnType<typeof useAuth>['profile']>;
      vi.mocked(useAuth).mockReturnValue({
        profile: { ...mockProfile, email: 'test@test.com', phone: null, avatar_url: null } as unknown as AuthProfile,
        user: { id: 'user-1', app_metadata: {}, user_metadata: {}, aud: 'authenticated', created_at: new Date().toISOString() } as unknown as User,
        isLoading: false,
        signOut: vi.fn(),
      } as unknown as ReturnType<typeof useAuth>);

      vi.mocked(logAuditEvent).mockResolvedValue(undefined);
      currentRoleData = [{ role: 'teacher', school_id: 'school-1' }];

      const mockQueryBuilder = {
        upsert: vi.fn().mockReturnThis(),
        select: vi.fn().mockResolvedValue({
          data: [
            { id: 'grade-1', assessment_id: 'assess-1', student_id: 'student-1' },
            { id: 'grade-2', assessment_id: 'assess-1', student_id: 'student-2' },
          ],
          error: null,
        }),
        in: vi.fn().mockReturnThis(),
        eq: vi.fn().mockResolvedValue({
          data: [
            { id: 'assessment-1', workflow_status: 'draft', grade_status: 'draft' },
          ],
          error: null,
        }),
      };

      vi.mocked(supabase.from).mockImplementation((tableName: string) => {
        if (tableName === 'user_roles') {
          return createMockQueryBuilder('user_roles') as never;
        }
        if (tableName === 'assessments') {
          // Mock for assessments table with .select().in().eq() chain
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
            eq: vi.fn().mockResolvedValue({
              data: [
                { id: 'assessment-1', workflow_status: 'draft', grade_status: 'draft' },
              ],
              error: null,
            }),
          } as never;
        }
        return mockQueryBuilder as never;
      });

      const { useBulkUpsertGrades } = await import('@/hooks/useGrades');
      const { result } = renderHook(() => useBulkUpsertGrades(), { wrapper });

      await result.current.mutateAsync([
        {
          assessment_id: 'assess-1',
          student_id: 'student-1',
          subject_id: 'subject-1',
          class_id: 'class-1',
          term_id: 'term-1',
          marks_obtained: 85,
          max_marks: 100,
          letter_grade: 'A',
        },
        {
          assessment_id: 'assess-1',
          student_id: 'student-2',
          subject_id: 'subject-1',
          class_id: 'class-1',
          term_id: 'term-1',
          marks_obtained: 90,
          max_marks: 100,
          letter_grade: 'A',
        },
      ]);

      await waitFor(() => {
        expect(logAuditEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            action: 'grades.bulk_upserted',
            entityType: 'grade',
            details: expect.objectContaining({
              count: 2,
            }),
          })
        );
      });
    });
  });

});
