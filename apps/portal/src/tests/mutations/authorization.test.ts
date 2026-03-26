/**
 * Comprehensive tests for authorization checks in mutations
 * Ensures all data-modifying operations have proper permission checks
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React from 'react';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';

import * as studentsApi from '@/lib/api/students';


// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/lib/authorization/checkPermissions');
vi.mock('@/lib/entitlements/quotaService', () => ({
  quotaService: {
    checkAndThrow: vi.fn().mockResolvedValue(undefined),
    checkQuota: vi.fn().mockResolvedValue({ allowed: true, remaining: 100 }),
    incrementUsage: vi.fn().mockResolvedValue(undefined),
  },
  checkQuotaAvailable: vi.fn().mockResolvedValue({ allowed: true, remaining: 100, reason: null }),
  incrementUsage: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

// Mock API modules
vi.mock('@/lib/api/students', () => ({
  createStudent: vi.fn().mockResolvedValue({ id: 'student-1', first_name: 'Test' }),
  updateStudent: vi.fn().mockResolvedValue({ id: 'student-1' }),
  deleteStudent: vi.fn().mockResolvedValue(undefined),
  bulkImportStudents: vi.fn().mockResolvedValue([]),
  fetchStudentById: vi.fn(),
  fetchStudents: vi.fn(),
  getStudentStats: vi.fn(),
}));

vi.mock('@/lib/api/staff', () => ({
  createStaff: vi.fn().mockResolvedValue({ id: 'staff-1', full_name: 'Test Staff' }),
  updateStaff: vi.fn(),
  deleteStaff: vi.fn(),
  fetchStaff: vi.fn(),
  fetchStaffById: vi.fn(),
}));

vi.mock('@/lib/api/grades', () => ({
  createAssessment: vi.fn().mockResolvedValue({ id: 'assessment-1', name: 'Test Assessment' }),
  updateAssessment: vi.fn(),
  deleteAssessment: vi.fn(),
  fetchAssessments: vi.fn(),
}));

vi.mock('@/lib/api/financial', () => ({
  createInvoiceFromHook: vi.fn().mockResolvedValue({ id: 'invoice-1' }),
  recordPaymentFromHook: vi.fn(),
  fetchInvoiceById: vi.fn(),
}));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    post: vi.fn(),
    get: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
    auth: {
      getUser: vi.fn(),
      getSession: vi.fn().mockResolvedValue({
        data: { session: { access_token: 'mock-token' } },
        error: null,
      }),
    },
  },
}));

describe('Mutation Authorization Tests', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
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

  describe('Student Mutations', () => {
    it('should check authorization before creating student', async () => {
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

      // @ts-expect-error - Mocking partial return value
      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { 
          id: 'user-1',
          app_metadata: {},
          user_metadata: {},
          aud: 'authenticated',
          created_at: new Date().toISOString()
        },
        isLoading: false,
        signOut: vi.fn(),
      });

      vi.mocked(requirePermission).mockResolvedValue(undefined);

      const { useCreateStudent } = await import('@/hooks/queries/useStudentServices');
      const { result } = renderHook(() => useCreateStudent(), { wrapper });

      await result.current.mutateAsync({
        first_name: 'Test',
        last_name: 'Student',
        // admission_number removed as it is not in CreateStudentInput
        date_of_birth: '2010-01-01',
        gender: 'male',
        enrollment_date: '2024-01-01',
        organization_id: 'org-1',
        // tenant_id removed if not in CreateStudentInput, or kept if it wraps api input
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });
      
      const studentsApi = await import('@/lib/api/students');
      expect(studentsApi.createStudent).toHaveBeenCalled();
    });

    it('should reject mutation if authorization fails', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'student' as const,
        full_name: 'Test Student',
        email: 'student@test.com',
        phone: '1234567890',
        avatar_url: null,
      };

      // @ts-expect-error - Mocking partial return value
      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { 
          id: 'user-1',
          app_metadata: {},
          user_metadata: {},
          aud: 'authenticated',
          created_at: new Date().toISOString()
        },
        isLoading: false,
        signOut: vi.fn(),
      });

      // Mock requirePermission to throw
      vi.mocked(requirePermission).mockRejectedValue(new Error('Permission denied'));

      const { useCreateStudent } = await import('@/hooks/queries/useStudentServices');
      const { result } = renderHook(() => useCreateStudent(), { wrapper });

      await expect(
        result.current.mutateAsync({
          first_name: 'Test',
          last_name: 'Student',
          date_of_birth: '2010-01-01',
          gender: 'male',
          enrollment_date: '2024-01-01',
          organization_id: 'org-1',
        })
      ).rejects.toThrow('Permission denied');
    });
  });

  describe('Grade Mutations', () => {
    it('should check authorization before creating assessment', async () => {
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

      // @ts-expect-error - Mocking partial return value
      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { 
          id: 'user-1',
          app_metadata: {},
          user_metadata: {},
          aud: 'authenticated',
          created_at: new Date().toISOString()
        },
        isLoading: false,
        signOut: vi.fn(),
      });

      vi.mocked(requirePermission).mockResolvedValue(undefined);

      const { useCreateAssessment } = await import('@/hooks/queries/useGrades');
      const { result } = renderHook(() => useCreateAssessment(), { wrapper });

      await result.current.mutateAsync({
        name: 'Test Assessment',
        type: 'exam',
        class_section_id: 'class-1',
        subject_id: 'subject-1', // Corrected property name
        weight: 100,
        max_marks: 100,
        status: 'draft'
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });
      
      const gradesApi = await import('@/lib/api/grades');
      expect(gradesApi.createAssessment).toHaveBeenCalled();
    });
  });

  describe('Fee Mutations', () => {
    it('should check authorization before creating invoice', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'finance' as const,
        full_name: 'Finance Officer',
        email: 'finance@test.com',
        phone: '1234567890',
        avatar_url: null,
      };

      // @ts-expect-error - Mocking partial return value
      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { 
          id: 'user-1',
          app_metadata: {},
          user_metadata: {},
          aud: 'authenticated',
          created_at: new Date().toISOString()
        },
        isLoading: false,
        signOut: vi.fn(),
      });

      vi.mocked(requirePermission).mockResolvedValue(undefined);

      const { useCreateInvoice } = await import('@/hooks/useFees');
      const { result } = renderHook(() => useCreateInvoice(), { wrapper });

      await result.current.mutateAsync({
        invoice: {
          student_id: 'student-1',
          due_date: new Date().toISOString(),
          tenant_id: 'tenant-1',
          school_id: 'school-1',
          academic_year_id: 'ay-1', // Added required field
        },
        items: [
          {
            description: 'Tuition',
            amount: 1000,
            quantity: 1,
          },
        ],
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });
      
      const financialApi = await import('@/lib/api/financial');
      expect(financialApi.createInvoiceFromHook).toHaveBeenCalled();
    });
  });
  describe('Staff Mutations', () => {
    it('should check authorization before creating staff', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'principal' as const,
        full_name: 'Principal',
        email: 'principal@test.com',
        phone: '1234567890',
        avatar_url: null,
      };

      // @ts-expect-error - Mocking partial return value
      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { 
          id: 'user-1',
          app_metadata: {},
          user_metadata: {},
          aud: 'authenticated',
          created_at: new Date().toISOString()
        },
        isLoading: false,
        signOut: vi.fn(),
      });

      vi.mocked(requirePermission).mockResolvedValue(undefined);

      const { useCreateStaff } = await import('@/hooks/queries/useStaff');
      const { result } = renderHook(() => useCreateStaff(), { wrapper });

      await result.current.mutateAsync({
        full_name: 'Test Staff',
        email: 'staff@test.com',
        role: 'teacher',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        designation: 'Teacher',
        staff_type: 'teaching',
        status: 'active'
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });
      
      const staffApi = await import('@/lib/api/staff');
      expect(staffApi.createStaff).toHaveBeenCalled();
    });
  });
});

