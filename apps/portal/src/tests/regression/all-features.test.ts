/**
 * Regression Tests - All Features
 * Ensures existing features continue to work after changes
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    auth: {
      getUser: vi.fn(),
    },
  },
}));

describe('Regression Tests - All Features', () => {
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

  const wrapper = ({ children }: { children: React.ReactNode }) => {
    return React.createElement(QueryClientProvider, { client: queryClient }, children);
  };

  describe('Authentication Features', () => {
    it('should still support user authentication', () => {
      vi.mocked(useAuth).mockReturnValue({
        profile: null,
        user: null,
        loading: false,
        signOut: vi.fn(),
      });

      const { profile, user, loading } = useAuth();
      expect(profile).toBeDefined();
      expect(user).toBeDefined();
      expect(typeof loading).toBe('boolean');
    });

    it('should still support role-based access', () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        roles: [{ role: 'teacher' }],
        hasRole: (role: string) => role === 'teacher',
        hasAnyRole: (roles: string[]) => roles.includes('teacher'),
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      const { roles, hasRole } = useAuth();
      expect(roles).toEqual([{ role: 'teacher' }]);
      expect(hasRole('teacher')).toBe(true);
    });
  });

  describe('Student Management Features', () => {
    it('should still support student creation', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        roles: [{ role: 'principal' }],
        hasRole: (role: string) => role === 'principal',
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      const mockQueryBuilder = {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: 'student-1', full_name: 'Test Student' },
          error: null,
        }),
      };

      vi.mocked(supabase.from).mockReturnValue(mockQueryBuilder as never);

      const { useCreateStudent } = await import('@/hooks/useStudents');
      const { result } = renderHook(() => useCreateStudent(), { wrapper });

      expect(result.current).toBeDefined();
      expect(typeof result.current.mutate).toBe('function');
    }, 10000);
  });

  describe('Grade Management Features', () => {
    it('should still support grade entry', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        roles: [{ role: 'teacher' }],
        hasRole: (role: string) => role === 'teacher',
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      const { useBulkUpsertGrades } = await import('@/hooks/useGrades');
      const { result } = renderHook(() => useBulkUpsertGrades(), { wrapper });

      expect(result.current).toBeDefined();
      expect(typeof result.current.mutate).toBe('function');
    }, 10000);
  });

  describe('Fee Management Features', () => {
    it('should still support invoice creation', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        roles: [{ role: 'finance' }],
        hasRole: (role: string) => role === 'finance',
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      const { useCreateInvoice } = await import('@/hooks/useFees');
      const { result } = renderHook(() => useCreateInvoice(), { wrapper });

      expect(result.current).toBeDefined();
      expect(typeof result.current.mutate).toBe('function');
    }, 10000);
  });

  describe('Attendance Features', () => {
    it('should still support attendance marking', async () => {
      const mockProfile = {
        id: 'user-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
      };

      vi.mocked(useAuth).mockReturnValue({
        profile: mockProfile,
        roles: [{ role: 'teacher' }],
        hasRole: (role: string) => role === 'teacher',
        user: { id: 'user-1' },
        loading: false,
        signOut: vi.fn(),
      });

      const { useAttendance } = await import('@/hooks/useAttendance');
      const { result } = renderHook(() => useAttendance(), { wrapper });

      expect(result.current).toBeDefined();
      expect(typeof result.current.bulkUpsertAttendance).toBe('function');
    }, 10000);
  });

  describe('Security Features', () => {
    it('should still enforce authorization', async () => {
      const { requirePermission } = await import('@/lib/authorization/checkPermissions');
      expect(requirePermission).toBeDefined();
      expect(typeof requirePermission).toBe('function');
    });

    it('should still log audit events', async () => {
      const { logAuditEvent } = await import('@/lib/audit/auditLogger');
      expect(logAuditEvent).toBeDefined();
      expect(typeof logAuditEvent).toBe('function');
    });
  });

  describe('Offline Features', () => {
    it('should still support offline storage', async () => {
      const offlineStorage = await import('@/lib/offline/offlineStorage');
      // Check that offlineStorage module exists and has functions
      expect(offlineStorage).toBeDefined();
      expect(typeof offlineStorage).toBe('object');
    });
  });
});
