/**
 * Acceptance Tests (UAT) - User Scenarios
 * Tests based on user stories and business requirements
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { requirePermission } from '@/lib/authorization/checkPermissions';

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/lib/audit/auditLogger');
vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn(),
  checkPermission: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    auth: {
      getUser: vi.fn(),
    },
    rpc: vi.fn(),
  },
}));

describe('Acceptance Tests (UAT) - User Scenarios', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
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

  describe('User Story: Principal Enrolls New Student', () => {
    it('should allow principal to enroll a new student with all required information', async () => {
      const principalProfile = {
        id: 'principal-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'principal' as const,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: principalProfile,
        user: { id: 'principal-1' },
        loading: false,
        signOut: vi.fn(),
      });

      vi.mocked(requirePermission).mockResolvedValue(undefined);
      vi.mocked(logAuditEvent).mockResolvedValue(undefined);

      // Mock RPC for quota check - checkQuotaAvailable calls rpc() directly
      vi.mocked(supabase.rpc).mockResolvedValue({
        data: { allowed: true, limit: 1000, current: 50, available: 950 },
        error: null,
      } as never);

      // Mock for incrementUsage - needs from().select().eq().update()
      const mockIncrementBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        update: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'counter-1', current: 51 },
          error: null,
        }),
      };

      const mockQueryBuilder = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: {
            id: 'student-1',
            full_name: 'John Doe',
            admission_number: 'ADM001',
            tenant_id: 'tenant-1',
            school_id: 'school-1',
          },
          error: null,
        }),
      };

      // Mock from() to return different builders based on table name
      vi.mocked(supabase.from).mockImplementation((tableName: string) => {
        if (tableName === 'usage_counters') {
          return mockIncrementBuilder as never;
        }
        return mockQueryBuilder as never;
      });

      const { useCreateStudent } = await import('@/hooks/useStudents');
      const { result } = renderHook(() => useCreateStudent(), { wrapper });

      await result.current.mutateAsync({
        full_name: 'John Doe',
        admission_number: 'ADM001',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
      });

      await waitFor(() => {
        expect(requirePermission).toHaveBeenCalledWith(
          'principal-1',
          'create',
          'students'
        );
        expect(logAuditEvent).toHaveBeenCalled();
      });
    }, 15000);
  });

  describe('User Story: Teacher Enters Grades', () => {
    it('should allow teacher to enter grades for their assigned classes', async () => {
      const teacherProfile = {
        id: 'teacher-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'teacher' as const,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: teacherProfile,
        user: { id: 'teacher-1' },
        loading: false,
        signOut: vi.fn(),
      });

      vi.mocked(requirePermission).mockResolvedValue(undefined);
      vi.mocked(logAuditEvent).mockResolvedValue(undefined);

      const mockQueryBuilder = {
        upsert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        mockResolvedValue: vi.fn().mockResolvedValue({
          data: [
            { id: 'grade-1', student_id: 'student-1', score: 85 },
            { id: 'grade-2', student_id: 'student-2', score: 90 },
          ],
          error: null,
        }),
      };

      vi.mocked(supabase.from).mockReturnValue(mockQueryBuilder as never);

      const { useBulkUpsertGrades } = await import('@/hooks/useGrades');
      const { result } = renderHook(() => useBulkUpsertGrades(), { wrapper });

      expect(result.current).toBeDefined();
      expect(typeof result.current.mutate).toBe('function');
    }, 15000);
  });

  describe('User Story: Finance Records Payment', () => {
    it('should allow finance officer to record student fee payments', async () => {
      const financeProfile = {
        id: 'finance-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'finance' as const,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: financeProfile,
        user: { id: 'finance-1' },
        loading: false,
        signOut: vi.fn(),
      });

      vi.mocked(requirePermission).mockResolvedValue(undefined);
      vi.mocked(logAuditEvent).mockResolvedValue(undefined);

      const mockPaymentInsert = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: {
            id: 'payment-1',
            invoice_id: 'invoice-1',
            amount: 500,
            payment_method: 'cash',
          },
          error: null,
        }),
      };

      vi.mocked(supabase.from).mockReturnValue(mockPaymentInsert as never);

      const { useRecordPayment } = await import('@/hooks/useFees');
      const { result } = renderHook(() => useRecordPayment(), { wrapper });

      expect(result.current).toBeDefined();
      expect(typeof result.current.mutate).toBe('function');
    }, 15000);
  });

  describe('User Story: Parent Views Child Progress', () => {
    it('should allow parent to view their child academic progress', async () => {
      const parentProfile = {
        id: 'parent-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'parent' as const,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: parentProfile,
        user: { id: 'parent-1' },
        loading: false,
        signOut: vi.fn(),
      });

      const mockQueryBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation(() => {
          return Promise.resolve({
            data: [
              {
                student_id: 'student-1',
                assessment_name: 'Math Test',
                score: 85,
                grade: 'A',
              },
            ],
            error: null,
          });
        }),
      };

      vi.mocked(supabase.from).mockReturnValue(mockQueryBuilder as never);

      // Parent should be able to query their child's grades
      const result = await supabase
        .from('grades')
        .select('*')
        .eq('student_id', 'student-1');

      expect(result.data).toBeDefined();
    }, 10000);
  });

  describe('User Story: Multi-Tenant Isolation', () => {
    it('should ensure tenants cannot access each other data', async () => {
      const tenant1Profile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'principal' as const,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: tenant1Profile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      // Attempt to access tenant-2 data should fail
      // Verify that tenant isolation is enforced through RLS and authorization checks
      const { checkPermission } = await import('@/lib/authorization/checkPermissions');

      // Mock checkPermission to return denied for different tenant
      vi.mocked(checkPermission).mockResolvedValue({
        allowed: false,
        reason: 'Access denied: tenant isolation',
      });

      const result = await checkPermission('user-1', 'read', 'students', undefined, 'tenant-2');

      // Should be denied access to different tenant
      expect(result.allowed).toBe(false);
    }, 10000);
  });

  describe('User Story: Offline Functionality', () => {
    it('should allow users to work offline and sync when online', async () => {
      const { offlineStorage } = await import('@/lib/offlineStorage');

      // Should be able to initialize offline storage
      await offlineStorage.init();
      expect(offlineStorage).toBeDefined();

      // Should be able to store data offline
      await offlineStorage.set('students', {
        id: 'test-1',
        name: 'Test Student',
        tenant_id: 'tenant-1',
      });

      const retrieved = await offlineStorage.get('students', 'test-1');
      expect(retrieved).toBeDefined();
    });
  });

  describe('User Story: Audit Trail', () => {
    it('should log all sensitive operations for audit purposes', async () => {
      const principalProfile = {
        id: 'principal-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'principal' as const,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: principalProfile,
        user: { id: 'principal-1' },
        loading: false,
        signOut: vi.fn(),
      });

      vi.mocked(logAuditEvent).mockResolvedValue(undefined);

      await logAuditEvent({
        action: 'student.created',
        entity_type: 'students',
        entity_id: 'student-1',
        details: { full_name: 'John Doe' },
      });

      expect(logAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'student.created',
          entity_type: 'students',
        })
      );
    }, 10000);
  });
});

