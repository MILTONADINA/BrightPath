/**
 * Admin Dashboard Hooks
 *
 * React Query hooks for admin-facing pages
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchAdminStats,
  fetchUsersWithRoles,
  fetchTenantUsersWithRoles,
  fetchAllRoles,
  fetchSchoolSettings,
  fetchTerms,
  fetchAcademicYears,
  fetchPrograms,
  fetchResearchProjects,
  fetchIntegrations,
  fetchSchoolProfile,
  updateSchoolProfile,
  fetchCommunicationSettings,
  saveCommunicationSettings,
  fetchTenantConfig,
  saveTenantConfig,
  type SchoolProfileData,
  type CommunicationSettings,
  _type } from '@/lib/api/admin';
import type {
  AdminStats,
  UserProfile,
  SchoolSettings,
  Term,
  AcademicYear,
  Program,
  Integration,
} from '@/lib/api/admin/dashboard';
import type { ResearchProject } from '@/lib/api/admin/school-settings';

// ... (existing exports)

// School Profile
export function useSchoolProfile(schoolId: string | undefined) {
  return useQuery({
    queryKey: ['school-profile', schoolId],
    queryFn: () => fetchSchoolProfile(schoolId!),
    enabled: !!schoolId,
  });
}

export function useUpdateSchoolProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ schoolId, data }: { schoolId: string; data: Partial<SchoolProfileData> }) =>
      updateSchoolProfile(schoolId, data),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({ queryKey: ['school-profile', variables.schoolId] });
      // Also invalidate tenant-level school settings if needed
    },
  });
}

// Communication Settings
export function useCommunicationSettings(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['communication-settings', tenantId],
    queryFn: () => fetchCommunicationSettings(tenantId!),
    enabled: !!tenantId,
  });
}

export function useUpdateCommunicationSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tenantId, settings }: { tenantId: string; settings: CommunicationSettings }) =>
      saveCommunicationSettings(tenantId, settings),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({ queryKey: ['communication-settings', variables.tenantId] });
    },
  });
}

// Tenant Config (Privacy, Localization)
export function useTenantConfig(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['tenant-config', tenantId],
    queryFn: () => fetchTenantConfig(tenantId!),
    enabled: !!tenantId,
  });
}

export function useUpdateTenantConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tenantId, config }: { tenantId: string; config: Record<string, unknown> }) =>
      saveTenantConfig(tenantId, config),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({ queryKey: ['tenant-config', variables.tenantId] });
    },
  });
}

// Re-export types
export type { AdminStats, UserProfile, SchoolSettings, Term, AcademicYear, Program, ResearchProject, Integration };

// Dashboard
export function useAdminStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['admin-stats', tenantId],
    queryFn: () => fetchAdminStats(tenantId!),
    enabled: !!tenantId,
  });
}

// Users & Roles
export function useUsersWithRoles(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['users-with-roles', tenantId],
    queryFn: () => fetchUsersWithRoles(tenantId!),
    enabled: !!tenantId,
  });
}

export function useTenantUsers(tenantId: string | undefined, search = '') {
    return useQuery({
        queryKey: ['tenant-users', tenantId, search],
        queryFn: () => fetchTenantUsersWithRoles(tenantId!, search),
        enabled: !!tenantId,
    });
}

export function useAllRoles() {
  return useQuery({
    queryKey: ['all-roles'],
    queryFn: fetchAllRoles,
  });
}

// School Settings
export function useSchoolSettings(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['school-settings', tenantId],
    queryFn: () => fetchSchoolSettings(tenantId!),
    enabled: !!tenantId,
  });
}

export function useTerms(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['terms', tenantId],
    queryFn: () => fetchTerms(tenantId!),
    enabled: !!tenantId,
  });
}

export function useAcademicYears(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['academic-years', tenantId],
    queryFn: () => fetchAcademicYears(tenantId!),
    enabled: !!tenantId,
  });
}

// Programs
export function usePrograms(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['programs', tenantId],
    queryFn: () => fetchPrograms(tenantId!),
    enabled: !!tenantId,
  });
}

// Research Projects
export function useResearchProjects(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['research-projects', tenantId],
    queryFn: () => fetchResearchProjects(tenantId!),
    enabled: !!tenantId,
  });
}

// Integrations
export function useIntegrations(tenantId: string | undefined) {
  return useQuery({
    queryKey: ['integrations', tenantId],
    queryFn: () => fetchIntegrations(tenantId!),
    enabled: !!tenantId,
  });
}
