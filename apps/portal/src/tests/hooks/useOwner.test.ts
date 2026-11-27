/**
 * Tests for useOwner hooks
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock all API functions
const mockFetchOwnerOrganization = vi.fn();
const mockFetchOrganizationSchools = vi.fn();
const mockFetchOwnerOrgViaRoles = vi.fn();
const mockFetchNetworkStats = vi.fn();
const mockFetchNetworkSubscription = vi.fn();
const mockFetchSchoolsListWithStats = vi.fn();
const mockFetchNetworkMetrics = vi.fn();
const mockFetchSchoolsWithPrincipals = vi.fn();
const mockFetchAvailablePrincipals = vi.fn();
const mockAssignPrincipal = vi.fn();
const mockInvitePrincipal = vi.fn();
const mockFetchSchoolsDirectoryList = vi.fn();
const mockCreateSchool = vi.fn();
const mockUpdateSchool = vi.fn();
const mockSuspendSchool = vi.fn();
const mockFetchNetworkDashboardStats = vi.fn();
const mockFetchOwnerInstitutions = vi.fn();
const mockCreateInstitution = vi.fn();
const mockFetchSchoolComparison = vi.fn();
const mockFetchAggregatedReport = vi.fn();
const mockFetchSharedResources = vi.fn();

vi.mock('@/lib/api/owner', () => ({
  fetchOwnerOrganization: (...args: unknown[]) => mockFetchOwnerOrganization(...args),
  fetchOrganizationSchools: (...args: unknown[]) => mockFetchOrganizationSchools(...args),
  fetchOwnerOrgViaRoles: (...args: unknown[]) => mockFetchOwnerOrgViaRoles(...args),
  fetchNetworkStats: (...args: unknown[]) => mockFetchNetworkStats(...args),
  fetchNetworkSubscription: (...args: unknown[]) => mockFetchNetworkSubscription(...args),
  fetchSchoolsListWithStats: (...args: unknown[]) => mockFetchSchoolsListWithStats(...args),
  fetchNetworkMetrics: (...args: unknown[]) => mockFetchNetworkMetrics(...args),
  fetchSchoolsWithPrincipals: (...args: unknown[]) => mockFetchSchoolsWithPrincipals(...args),
  fetchAvailablePrincipals: (...args: unknown[]) => mockFetchAvailablePrincipals(...args),
  assignPrincipal: (...args: unknown[]) => mockAssignPrincipal(...args),
  invitePrincipal: (...args: unknown[]) => mockInvitePrincipal(...args),
  fetchSchoolsDirectoryList: (...args: unknown[]) => mockFetchSchoolsDirectoryList(...args),
  createSchool: (...args: unknown[]) => mockCreateSchool(...args),
  updateSchool: (...args: unknown[]) => mockUpdateSchool(...args),
  suspendSchool: (...args: unknown[]) => mockSuspendSchool(...args),
  fetchNetworkDashboardStats: (...args: unknown[]) => mockFetchNetworkDashboardStats(...args),
  fetchOwnerInstitutions: (...args: unknown[]) => mockFetchOwnerInstitutions(...args),
  createInstitution: (...args: unknown[]) => mockCreateInstitution(...args),
  fetchSchoolComparison: (...args: unknown[]) => mockFetchSchoolComparison(...args),
  fetchAggregatedReport: (...args: unknown[]) => mockFetchAggregatedReport(...args),
  fetchSharedResources: (...args: unknown[]) => mockFetchSharedResources(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user-1', tenant_id: 'tenant-1' },
    user: { id: 'user-1' },
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import {
  useOwnerOrganization,
  useOrganizationSchools,
  useNetworkStats,
  useSchoolsWithPrincipals,
  useAssignPrincipal,
  useCreateSchool,
  useNetworkDashboardStats,
  useOwnerInstitutions,
  useCreateInstitution,
} from '@/hooks/useOwner';
import { toast } from 'sonner';

describe('useOwner hooks', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  describe('useOwnerOrganization', () => {
    it('fetches owner organization by userId', async () => {
      const org = { id: 'org-1', name: 'My Org' };
      mockFetchOwnerOrganization.mockResolvedValue(org);

      const { result } = renderHook(() => useOwnerOrganization('user-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(org);
      expect(mockFetchOwnerOrganization).toHaveBeenCalledExactlyOnceWith();
    });

    it('does not fetch when userId is undefined', () => {
      const { result } = renderHook(() => useOwnerOrganization(undefined), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
      expect(mockFetchOwnerOrganization).not.toHaveBeenCalled();
    });
  });

  describe('useOrganizationSchools', () => {
    it('fetches schools for an organization', async () => {
      const schools = [{ id: 'school-1', name: 'School A' }];
      mockFetchOrganizationSchools.mockResolvedValue(schools);

      const { result } = renderHook(() => useOrganizationSchools('org-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(schools);
      expect(mockFetchOrganizationSchools).toHaveBeenCalledWith('org-1');
    });

    it('does not fetch when organizationId is undefined', () => {
      const { result } = renderHook(() => useOrganizationSchools(undefined), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useNetworkStats', () => {
    it('fetches network stats', async () => {
      const stats = { totalSchools: 5, totalStudents: 1000, totalStaff: 100 };
      mockFetchNetworkStats.mockResolvedValue(stats);

      const { result } = renderHook(() => useNetworkStats('org-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(stats);
    });
  });

  describe('useSchoolsWithPrincipals', () => {
    it('fetches schools with principals', async () => {
      const schools = [{ id: 'school-1', name: 'School A', principal: null }];
      mockFetchSchoolsWithPrincipals.mockResolvedValue(schools);

      const { result } = renderHook(() => useSchoolsWithPrincipals('org-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(schools);
      expect(mockFetchSchoolsWithPrincipals).toHaveBeenCalledExactlyOnceWith();
    });
  });

  describe('useAssignPrincipal', () => {
    it('calls assignPrincipal and shows success toast', async () => {
      mockAssignPrincipal.mockResolvedValue({ id: 'assignment-1' });

      const { result } = renderHook(() => useAssignPrincipal(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({ schoolId: 'school-1', userId: 'user-2' });
      });

      expect(mockAssignPrincipal).toHaveBeenCalledWith('school-1', 'user-2');
      expect(toast.success).toHaveBeenCalledWith('Principal assigned successfully');
    });

    it('shows error toast on failure', async () => {
      mockAssignPrincipal.mockRejectedValue(new Error('Assignment failed'));

      const { result } = renderHook(() => useAssignPrincipal(), { wrapper });

      await act(async () => {
        try {
          await result.current.mutateAsync({ schoolId: 'school-1', userId: 'user-2' });
        } catch {
          // expected
        }
      });

      expect(toast.error).toHaveBeenCalledWith(
        'Failed to assign principal: Assignment failed'
      );
    });
  });

  describe('useCreateSchool', () => {
    it('creates a school and invalidates queries', async () => {
      const NEW_SCHOOL = {
        name: 'New School',
        address: '1 Main St',
        phone: '+254700000000',
        email: 'school@example.com',
        school_type: 'secondary',
      };
      mockCreateSchool.mockResolvedValue({ id: 'school-new', name: 'New School' });

      const { result } = renderHook(() => useCreateSchool(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({
          organizationId: 'org-1',
          data: NEW_SCHOOL,
        });
      });

      expect(mockCreateSchool).toHaveBeenCalledWith('org-1', NEW_SCHOOL);
      expect(toast.success).toHaveBeenCalledWith('School created successfully');
    });
  });

  describe('useNetworkDashboardStats', () => {
    it('fetches dashboard stats without parameters', async () => {
      const stats = { schools: 10, students: 5000 };
      mockFetchNetworkDashboardStats.mockResolvedValue(stats);

      const { result } = renderHook(() => useNetworkDashboardStats(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(stats);
      expect(mockFetchNetworkDashboardStats).toHaveBeenCalled();
    });
  });

  describe('useOwnerInstitutions', () => {
    it('fetches institutions list', async () => {
      const institutions = [{ id: 'inst-1', name: 'Inst A' }];
      mockFetchOwnerInstitutions.mockResolvedValue(institutions);

      const { result } = renderHook(() => useOwnerInstitutions(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(institutions);
    });
  });

  describe('useCreateInstitution', () => {
    it('creates institution and shows success toast', async () => {
      mockCreateInstitution.mockResolvedValue(undefined);

      const { result } = renderHook(() => useCreateInstitution(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({ name: 'New Inst', admin_email: 'admin@example.com', admin_name: 'Admin User' });
      });

      expect(mockCreateInstitution).toHaveBeenCalledWith({ name: 'New Inst', admin_email: 'admin@example.com', admin_name: 'Admin User' });
      expect(toast.success).toHaveBeenCalledWith('Institution created');
    });
  });
});
