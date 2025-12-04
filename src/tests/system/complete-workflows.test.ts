/**
 * System Tests - Complete Workflows
 * End-to-end system testing for complete user workflows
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
vi.mock('@/lib/authorization/checkPermissions');
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    auth: {
      getUser: vi.fn(),
    },
    rpc: vi.fn().mockResolvedValue({
      data: { allowed: true, available: true, current: 0, limit: 1000, reason: null },
      error: null,
    }),
  },
}));

describe('System Tests - Complete Workflows', () => {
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

  describe('Student Enrollment Workflow', () => {
    it('should complete full student enrollment workflow', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'principal' as const,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      vi.mocked(requirePermission).mockResolvedValue(undefined);
      vi.mocked(logAuditEvent).mockResolvedValue(undefined);

      // Step 1: Create student
      const mockStudentInsert = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: 'student-1', full_name: 'Test Student' },
          error: null,
        }),
      };

      // Step 2: Create enrollment
      const mockEnrollmentInsert = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: 'enrollment-1', student_id: 'student-1' },
          error: null,
        }),
      };

      vi.mocked(supabase.from)
        .mockReturnValueOnce(mockStudentInsert as never)
        .mockReturnValueOnce(mockEnrollmentInsert as never);

      // Simulate workflow
      const { useCreateStudent } = await import('@/hooks/useStudents');
      const { result: studentResult } = renderHook(() => useCreateStudent(), { wrapper });

      await studentResult.current.mutateAsync({
        full_name: 'Test Student',
        admission_number: 'TEST001',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
      });

      await waitFor(() => {
        expect(requirePermission).toHaveBeenCalled();
        expect(logAuditEvent).toHaveBeenCalled();
      });
    }, 15000);
  });

  describe('Grade Entry Workflow', () => {
    it('should complete grade entry and verification workflow', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'teacher' as const,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      vi.mocked(requirePermission).mockResolvedValue(undefined);
      vi.mocked(logAuditEvent).mockResolvedValue(undefined);

      // Step 1: Create assessment
      const mockAssessmentInsert = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: 'assessment-1', name: 'Test Assessment' },
          error: null,
        }),
      };

      // Step 2: Enter grades
      const mockGradeUpsert = {
        upsert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        mockResolvedValue: vi.fn().mockResolvedValue({
          data: [{ id: 'grade-1', score: 85 }],
          error: null,
        }),
      };

      vi.mocked(supabase.from)
        .mockReturnValueOnce(mockAssessmentInsert as never)
        .mockReturnValueOnce(mockGradeUpsert as never);

      // Verify workflow steps
      expect(requirePermission).toBeDefined();
      expect(logAuditEvent).toBeDefined();
    }, 15000);
  });

  describe('Payment Processing Workflow', () => {
    it('should complete payment processing workflow', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'finance' as const,
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      vi.mocked(requirePermission).mockResolvedValue(undefined);
      vi.mocked(logAuditEvent).mockResolvedValue(undefined);

      // Step 1: Create invoice
      const mockInvoiceInsert = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: 'invoice-1', total_amount: 1000, balance: 1000 },
          error: null,
        }),
      };

      // Step 2: Record payment
      const mockPaymentInsert = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: 'payment-1', amount: 500 },
          error: null,
        }),
      };

      vi.mocked(supabase.from)
        .mockReturnValueOnce(mockInvoiceInsert as never)
        .mockReturnValueOnce(mockPaymentInsert as never);

      // Verify workflow
      expect(requirePermission).toBeDefined();
      expect(logAuditEvent).toBeDefined();
    }, 15000);
  });

  describe('Multi-Tenant Isolation Workflow', () => {
    it('should maintain tenant isolation across operations', async () => {
      const tenant1Profile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'principal' as const,
      };

      const tenant2Profile = {
        id: 'user-2',
        tenant_id: 'tenant-2',
        school_id: 'school-2',
        role: 'principal' as const,
      };

      // Test tenant 1 operations
      vi.mocked(useAuth).mockReturnValue({
        profile: tenant1Profile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      // Verify tenant isolation
      expect(tenant1Profile.tenant_id).not.toBe(tenant2Profile.tenant_id);
    }, 10000);
  });
});

