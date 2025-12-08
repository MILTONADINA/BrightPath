/**
 * Comprehensive tests for audit logging in mutations
 * Ensures all sensitive operations are properly logged
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { logAuditEvent, logPaymentProcessing } from '@/lib/audit/auditLogger';
import { supabase } from '@/integrations/supabase/client';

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
    upsert: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(), // Add missing .in() method
    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
  };
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn((tableName: string) => createMockQueryBuilder(tableName)),
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: 'user-1' } },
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

  describe('Student Mutations', () => {
    it('should log audit event when creating student', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'owner' as const,
        full_name: 'Test Owner',
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      vi.mocked(logAuditEvent).mockResolvedValue(undefined);
      currentRoleData = [{ role: 'owner', school_id: 'school-1' }];

      const mockQueryBuilder = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: 'student-1', full_name: 'Test Student', admission_number: 'TEST001' },
          error: null,
        }),
      };

      // Mock RPC for quota check
      vi.mocked(supabase.rpc).mockResolvedValue({
        data: { allowed: true, remaining: 100 },
        error: null,
      });

      // Mock usage_counters for quota service
      const mockUsageCountersBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        gte: vi.fn().mockReturnThis(),
        lte: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        insert: vi.fn().mockResolvedValue({ data: null, error: null }),
        upsert: vi.fn().mockResolvedValue({ data: null, error: null }),
      };

      vi.mocked(supabase.from).mockImplementation((tableName: string) => {
        if (tableName === 'user_roles') {
          return createMockQueryBuilder('user_roles') as never;
        }
        if (tableName === 'usage_counters') {
          return mockUsageCountersBuilder as never;
        }
        return mockQueryBuilder as never;
      });

      const { useCreateStudent } = await import('@/hooks/useStudents');
      const { result } = renderHook(() => useCreateStudent(), { wrapper });

      await result.current.mutateAsync({
        full_name: 'Test Student',
        admission_number: 'TEST001',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
      });

      await waitFor(() => {
        expect(logAuditEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            action: 'create_student',
            entity_type: 'student',
            description: expect.stringContaining('Student created'),
            metadata: expect.objectContaining({
              admission_number: 'TEST001',
            }),
          })
        );
      });
    });

    it('should log audit event with old/new values when updating student', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'owner' as const,
        full_name: 'Test Owner',
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      vi.mocked(logAuditEvent).mockResolvedValue(undefined);
      currentRoleData = [{ role: 'owner', school_id: 'school-1' }];

      // Mock old values fetch - needs chainable eq().eq().maybeSingle()
      const mockOldValuesBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation(() => {
          return {
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { full_name: 'Old Name', admission_number: 'TEST001' },
              error: null,
            }),
          };
        }),
      };

      // Mock update builder
      const mockUpdateBuilder = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: 'student-1', full_name: 'New Name', admission_number: 'TEST001' },
          error: null,
        }),
      };

      // Mock profiles table for profile update and authorization
      const mockProfilesUpdateBuilder = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockResolvedValue({ data: null, error: null }),
      };
      const mockProfilesAuthBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { tenant_id: 'tenant-1', school_id: 'school-1' },
          error: null,
        }),
      };

      let callCount = 0;
      let profilesCallCount = 0;
      vi.mocked(supabase.from).mockImplementation((tableName: string) => {
        if (tableName === 'user_roles') {
          return createMockQueryBuilder('user_roles') as never;
        }
        if (tableName === 'profiles') {
          profilesCallCount++;
          if (profilesCallCount === 1) return mockProfilesAuthBuilder as never;
          return mockProfilesUpdateBuilder as never;
        }
        if (tableName === 'students') {
          callCount++;
          // Order: 1) entity access check (in requirePermission), 2) old values fetch, 3) update
          if (callCount === 1) {
            // For entity access check - code does:
            // let query = from().select("tenant_id").eq("id", entityId);
            // query = query.select("tenant_id, school_id").eq("id", entityId);
            // query.maybeSingle()
            // The result of the first eq() (stored in query) must have select() method
            const secondEq = {
              maybeSingle: vi.fn().mockResolvedValue({
                data: { tenant_id: 'tenant-1', school_id: 'school-1' },
                error: null,
              }),
            };
            const secondSelect = {
              eq: vi.fn().mockReturnValue(secondEq),
            };
            const firstEq = {
              select: vi.fn().mockReturnValue(secondSelect),
              eq: vi.fn().mockReturnThis(),
            };
            const firstSelect = {
              select: vi.fn().mockReturnThis(),
              eq: vi.fn().mockReturnValue(firstEq),
            };
            const fromResult = {
              select: vi.fn().mockReturnValue(firstSelect),
            };
            return fromResult as never;
          }
          if (callCount === 2) return mockOldValuesBuilder as never;
          return mockUpdateBuilder as never;
        }
        return createMockQueryBuilder(tableName) as never;
      });

      const { useUpdateStudent } = await import('@/hooks/useStudents');
      const { result } = renderHook(() => useUpdateStudent(), { wrapper });

      await result.current.mutateAsync({
        studentId: 'student-1',
        profileId: 'profile-1',
        data: { full_name: 'New Name', admission_number: 'TEST001' },
      });

      await waitFor(() => {
        expect(logAuditEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            action: 'update_student',
            entity_type: 'student',
            description: expect.stringContaining('Student updated'),
            metadata: expect.objectContaining({
              admission_number: 'TEST001',
            }),
          })
        );
      });
    });

    it('should log audit event when deleting student', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'owner' as const,
        full_name: 'Test Owner',
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      vi.mocked(logAuditEvent).mockResolvedValue(undefined);
      currentRoleData = [{ role: 'owner', school_id: 'school-1' }];

      // Mock student data fetch before deletion - needs chainable eq().eq().maybeSingle()
      const mockSelectBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation(() => {
          return {
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'student-1', full_name: 'Test Student', admission_number: 'TEST001' },
              error: null,
            }),
          };
        }),
      };

      // Mock delete builder
      const mockDeleteBuilder = {
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation((column: string) => {
          // First eq returns this, second eq returns promise
          if (column === 'id') {
            return {
              eq: vi.fn().mockResolvedValue({
                data: null,
                error: null,
              }),
            };
          }
          return mockDeleteBuilder;
        }),
      };

      // Mock profiles table for authorization
      const mockProfilesAuthBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { tenant_id: 'tenant-1', school_id: 'school-1' },
          error: null,
        }),
      };
      const mockProfilesDeleteBuilder = {
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockResolvedValue({ data: null, error: null }),
      };

      let callCount = 0;
      let profilesCallCount = 0;
      vi.mocked(supabase.from).mockImplementation((tableName: string) => {
        if (tableName === 'user_roles') {
          return createMockQueryBuilder('user_roles') as never;
        }
        if (tableName === 'profiles') {
          profilesCallCount++;
          if (profilesCallCount === 1) return mockProfilesAuthBuilder as never;
          return mockProfilesDeleteBuilder as never;
        }
        if (tableName === 'students') {
          callCount++;
          // Order: 1) entity access check (in requirePermission), 2) student data fetch, 3) delete
          if (callCount === 1) {
            // For entity access check - code does:
            // let query = from().select("tenant_id").eq("id", entityId);
            // query = query.select("tenant_id, school_id").eq("id", entityId);
            // query.maybeSingle()
            const secondEq = {
              maybeSingle: vi.fn().mockResolvedValue({
                data: { tenant_id: 'tenant-1', school_id: 'school-1' },
                error: null,
              }),
            };
            const secondSelect = {
              eq: vi.fn().mockReturnValue(secondEq),
            };
            const firstEq = {
              select: vi.fn().mockReturnValue(secondSelect),
              eq: vi.fn().mockReturnThis(),
            };
            const firstSelect = {
              select: vi.fn().mockReturnThis(),
              eq: vi.fn().mockReturnValue(firstEq),
            };
            const fromResult = {
              select: vi.fn().mockReturnValue(firstSelect),
            };
            return fromResult as never;
          }
          if (callCount === 2) return mockSelectBuilder as never;
          return mockDeleteBuilder as never;
        }
        return createMockQueryBuilder(tableName) as never;
      });

      const { useDeleteStudent } = await import('@/hooks/useStudents');
      const { result } = renderHook(() => useDeleteStudent(), { wrapper });

      await result.current.mutateAsync({ studentId: 'student-1', profileId: 'profile-1' });

      await waitFor(() => {
        expect(logAuditEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            action: 'delete_student',
            entity_type: 'student',
            description: expect.stringContaining('Student deleted'),
            metadata: expect.objectContaining({
              admission_number: 'TEST001',
            }),
          })
        );
      });
    });
  });

  describe('Bulk Operations', () => {
    it('should log audit event for bulk grade upsert', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'teacher' as const,
        full_name: 'Test Teacher',
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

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
          score: 85,
          grade: 'A',
        },
        {
          assessment_id: 'assess-1',
          student_id: 'student-2',
          score: 90,
          grade: 'A',
        },
      ]);

      await waitFor(() => {
        expect(logAuditEvent).toHaveBeenCalledWith(
          expect.objectContaining({
            action: 'bulk_upsert_grades',
            entity_type: 'grade',
            description: expect.stringContaining('Bulk upserted 2 grade'),
            metadata: expect.objectContaining({
              assessment_id: 'assess-1',
              grade_count: 2,
              student_ids: expect.arrayContaining(['student-1', 'student-2']),
            }),
          })
        );
      });
    });
  });

  describe('Payment Operations', () => {
    it('should log audit event when recording payment', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        role: 'finance' as const,
        full_name: 'Test Finance',
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      vi.mocked(logAuditEvent).mockResolvedValue(undefined);
      currentRoleData = [{ role: 'finance', school_id: 'school-1' }];

      // Mock invoice fetch (first call - for paid_amount, total_amount, tenant_id)
      const mockInvoiceFetchBuilder1 = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation(() => {
          return {
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({
              data: { id: 'invoice-1', paid_amount: 0, total_amount: 1000, tenant_id: 'tenant-1' },
              error: null,
            }),
          };
        }),
      };

      // Mock invoice update
      const mockInvoiceUpdateBuilder = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation(() => {
          return {
            eq: vi.fn().mockResolvedValue({
              data: null,
              error: null,
            }),
          };
        }),
      };

      // Mock invoice fetch (second call - for tenant_id for receipt)
      const mockInvoiceFetchBuilder2 = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation(() => {
          return {
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({
              data: { tenant_id: 'tenant-1' },
              error: null,
            }),
          };
        }),
      };

      // Mock payment insert with proper chaining support
      let paymentOperationCount = 0;
      const mockPaymentBuilder = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockImplementation(() => {
          paymentOperationCount++;
          if (paymentOperationCount === 1) {
            // First call: idempotency check - no existing payment
            return Promise.resolve({ data: null, error: null });
          } else {
            // Second call: return inserted payment
            return Promise.resolve({
              data: {
                id: 'payment-1',
                amount: 500,
                invoice_id: 'invoice-1',
                status: 'completed',
                tenant_id: 'tenant-1'
              },
              error: null,
            });
          }
        }),
        update: vi.fn().mockReturnThis(),
        delete: vi.fn().mockReturnThis(),
      };

      // Mock profiles for audit logger
      const mockProfilesBuilder = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { tenant_id: 'tenant-1' },
          error: null,
        }),
      };

      // Mock audit_logs for audit logger
      const mockAuditLogsBuilder = {
        insert: vi.fn().mockResolvedValue({
          data: null,
          error: null,
        }),
      };

      // Mock receipts table
      const mockReceiptsBuilder = {
        insert: vi.fn().mockResolvedValue({
          data: null,
          error: null,
        }),
      };

      const invoiceCallCount = 0;
      vi.mocked(supabase.from).mockImplementation((tableName: string) => {
        if (tableName === 'user_roles') {
          return createMockQueryBuilder('user_roles') as never;
        }
        if (tableName === 'profiles') {
          return mockProfilesBuilder as never;
        }
        if (tableName === 'audit_logs') {
          return mockAuditLogsBuilder as never;
        }
        if (tableName === 'receipts') {
          return mockReceiptsBuilder as never;
        }
        if (tableName === 'invoices') {
          // Create a comprehensive invoice mock that supports all chaining patterns
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: {
                id: 'invoice-1',
                total_amount: 1000,
                paid_amount: 0,
                tenant_id: 'tenant-1'
              },
              error: null,
            }),
            single: vi.fn().mockResolvedValue({
              data: { tenant_id: 'tenant-1' },
              error: null,
            }),
            update: vi.fn().mockReturnThis(),
          } as never;
        }
        if (tableName === 'payments') {
          return mockPaymentBuilder as never;
        }
        return createMockQueryBuilder(tableName) as never;
      });

      // Mock RPC - not needed for useRecordPayment (it uses manual rollback)
      vi.mocked(supabase.rpc).mockResolvedValue({
        data: null,
        error: null,
      });

      const { useRecordPayment } = await import('@/hooks/useFees');
      const { result } = renderHook(() => useRecordPayment(), { wrapper });

      await result.current.mutateAsync({
        invoice_id: 'invoice-1',
        amount: 500,
        method: 'mpesa',
        status: 'completed',
      });

      await waitFor(() => {
        expect(logPaymentProcessing).toHaveBeenCalled();
      });
    });
  });
});

